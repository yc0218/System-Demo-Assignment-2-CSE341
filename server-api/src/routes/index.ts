import { Router } from 'express';
import { adminController } from '../controllers/adminController';
import { authController } from '../controllers/authController';
import { studentController } from '../controllers/studentController';
import { teacherController } from '../controllers/teacherController';
import { requireRole } from '../middleware/auth';
import { loginLimiter } from '../middleware/rateLimit';
import type { AuthService } from '../services/AuthService';
import type { ProgressTrackerService } from '../services/ProgressTrackerService';
import type { TelemetrySyncService } from '../services/TelemetrySyncService';

export interface Services {
  auth: AuthService;
  telemetry: TelemetrySyncService;
  progress: ProgressTrackerService;
}

/** Every route under /api/v1. Anything not listed as public needs a role. */
export function createRoutes({ auth, telemetry, progress }: Services): Router {
  const router = Router();

  // Public
  const login = authController(auth);
  router.get('/health', (_req, res) => void res.json({ ok: true }));
  router.get('/auth/children', login.children);
  router.post('/auth/picture-login', loginLimiter('studentId'), login.pictureLogin);
  router.post('/auth/staff-login', loginLimiter('email'), login.staffLogin);

  // Student
  const student = studentController(telemetry, progress);
  router.get('/student/home', requireRole(auth, 'student'), student.home);
  router.post('/telemetry/sync', requireRole(auth, 'student'), student.sync);

  // Teacher
  const teacher = teacherController(progress);
  const teacherRoutes = Router();
  teacherRoutes.use(requireRole(auth, 'teacher'));
  teacherRoutes.get('/plugins', teacher.plugins);
  teacherRoutes.get('/students', teacher.students);
  teacherRoutes.get('/students/:studentId/progress', teacher.progress);
  teacherRoutes.get('/students/:studentId/report', teacher.report);
  teacherRoutes.get('/students/:studentId/sensory-profile', teacher.sensoryProfile);
  teacherRoutes.put('/students/:studentId/sensory-profile', teacher.saveSensoryProfile);
  teacherRoutes.get('/students/:studentId/assignments', teacher.assignments);
  teacherRoutes.put('/students/:studentId/assignments', teacher.saveAssignments);
  router.use('/teacher', teacherRoutes);

  // Admin
  const admin = adminController(auth);
  const adminRoutes = Router();
  adminRoutes.use(requireRole(auth, 'admin'));
  adminRoutes.get('/users', admin.users);
  adminRoutes.post('/users', admin.createUser);
  adminRoutes.patch('/users/:id', admin.updateUser);
  adminRoutes.get('/plugins', admin.plugins);
  adminRoutes.post('/plugins', admin.registerPlugin);
  adminRoutes.patch('/plugins/:id', admin.enablePlugin);
  router.use('/admin', adminRoutes);

  return router;
}
