import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ActivityLog, StudentProgress } from '@ppdk/shared-contracts';
import { createApp } from './app';
import { connectDatabase, migrate, type DatabaseConnection } from './models/database';
import { DataRepository } from './models/DataRepository';
import { DEMO_CHILDREN, DEMO_STAFF, seedDemoData } from './seed';

/* Runs against real PostgreSQL SQL: PGlite by default, or TEST_DATABASE_URL (an empty database). */

type Child = (typeof DEMO_CHILDREN)[number];
const [aina, danish, , kavin] = DEMO_CHILDREN as [Child, Child, Child, Child];
let connection: DatabaseConnection;
let app: Express;
const tokens = { student: '', teacher: '', admin: '' };

beforeAll(async () => {
  connection = await connectDatabase({ url: process.env.TEST_DATABASE_URL });
  await migrate(connection);
  await seedDemoData(new DataRepository(connection.db), 4);
  app = createApp(connection.db, { jwtSecret: 'test-secret-that-is-long-enough-to-use', bcryptRounds: 4 });
  tokens.student = (await request(app).post('/api/v1/auth/picture-login').send({ studentId: aina.id, icons: aina.passcode })).body.token;
  tokens.teacher = (await request(app).post('/api/v1/auth/staff-login').send(DEMO_STAFF.teacher)).body.token;
  tokens.admin = (await request(app).post('/api/v1/auth/staff-login').send(DEMO_STAFF.admin)).body.token;
});
afterAll(() => connection.close());

type Method = 'get' | 'post' | 'put' | 'patch';
const call = (role: keyof typeof tokens | null, method: Method, path: string, body?: object) => {
  const req = request(app)[method](`/api/v1${path}`);
  if (role) req.set('Authorization', `Bearer ${tokens[role]}`);
  return body ? req.send(body) : req;
};

const makeLog = (overrides: Partial<ActivityLog> = {}): ActivityLog => ({
  logId: crypto.randomUUID(), studentId: aina.id, deviceId: crypto.randomUUID(), pluginId: 'letter-sounds', pluginVersion: '1.0.0',
  domain: 'literacy', level: 1, roundsTotal: 5, correctFirstTry: 4, attempts: 6, hintsUsed: 0, durationMs: 60_000,
  stars: 3, badges: [], completedAt: new Date().toISOString(), ...overrides,
});
const countActivities = async () => ((await call('teacher', 'get', `/teacher/students/${aina.id}/progress`)).body as StudentProgress).totals.activities;

describe('role-based access', () => {
  const routes: { method: Method; path: string; allowed: keyof typeof tokens }[] = [
    { method: 'get', path: '/student/home', allowed: 'student' },
    { method: 'post', path: '/telemetry/sync', allowed: 'student' },
    { method: 'get', path: '/teacher/plugins', allowed: 'teacher' },
    { method: 'get', path: '/teacher/students', allowed: 'teacher' },
    { method: 'get', path: `/teacher/students/${aina.id}/progress`, allowed: 'teacher' },
    { method: 'get', path: `/teacher/students/${aina.id}/report`, allowed: 'teacher' },
    { method: 'get', path: `/teacher/students/${aina.id}/sensory-profile`, allowed: 'teacher' },
    { method: 'put', path: `/teacher/students/${aina.id}/sensory-profile`, allowed: 'teacher' },
    { method: 'get', path: `/teacher/students/${aina.id}/assignments`, allowed: 'teacher' },
    { method: 'put', path: `/teacher/students/${aina.id}/assignments`, allowed: 'teacher' },
    { method: 'get', path: '/admin/users', allowed: 'admin' },
    { method: 'post', path: '/admin/users', allowed: 'admin' },
    { method: 'patch', path: `/admin/users/${aina.id}`, allowed: 'admin' },
    { method: 'get', path: '/admin/plugins', allowed: 'admin' },
    { method: 'post', path: '/admin/plugins', allowed: 'admin' },
    { method: 'patch', path: '/admin/plugins/letter-sounds', allowed: 'admin' },
  ];

  it.each(routes)('$method $path is only for the $allowed', async ({ method, path, allowed }) => {
    expect((await call(null, method, path)).status).toBe(401);
    for (const role of ['student', 'teacher', 'admin'] as const) {
      const { status } = await call(role, method, path);
      if (role === allowed) expect([401, 403]).not.toContain(status);
      else expect(status).toBe(403);
    }
  });

  it('stops a teacher from opening a child in another class', async () => {
    for (const page of ['progress', 'report', 'sensory-profile', 'assignments']) {
      expect((await call('teacher', 'get', `/teacher/students/${kavin.id}/${page}`)).status).toBe(403);
    }
  });

  it('refuses a token that was changed', async () => {
    const [header, , signature] = tokens.student.split('.');
    const forged = Buffer.from(JSON.stringify({ sub: DEMO_STAFF.admin.id, role: 'admin' })).toString('base64url');
    const response = await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${header}.${forged}.${signature}`);
    expect(response.status).toBe(401);
  });
});

describe('telemetry sync', () => {
  it('stores a batch once, however many times it is sent', async () => {
    const before = await countActivities();
    const logs = [makeLog(), makeLog(), makeLog()];
    const first = await call('student', 'post', '/telemetry/sync', { logs });
    const second = await call('student', 'post', '/telemetry/sync', { logs });
    expect(first.body).toMatchObject({ duplicateIds: [], rejectedIds: [] });
    expect(second.body.syncedIds).toHaveLength(3);
    expect(second.body.duplicateIds).toHaveLength(3);
    expect(await countActivities()).toBe(before + 3);
  });

  it('stores one copy when the same batch arrives several times at once', async () => {
    const before = await countActivities();
    const logs = [makeLog(), makeLog()];
    await Promise.all(Array.from({ length: 5 }, () => call('student', 'post', '/telemetry/sync', { logs })));
    expect(await countActivities()).toBe(before + 2);
  });

  it('rejects one bad log and keeps the good ones', async () => {
    const good = makeLog();
    const bad = makeLog({ stars: 99 });
    const { body } = await call('student', 'post', '/telemetry/sync', { logs: [bad, good] });
    expect(body).toMatchObject({ syncedIds: [good.logId], rejectedIds: [bad.logId] });
  });

  it('does not let a child write results for another child', async () => {
    const log = makeLog({ studentId: danish.id });
    const { body } = await call('student', 'post', '/telemetry/sync', { logs: [log] });
    expect(body).toMatchObject({ syncedIds: [], rejectedIds: [log.logId] });
  });
});

describe('teacher and administrator work', () => {
  it('changes a sensory profile and the child receives it (UC7)', async () => {
    const profile = { highContrast: true, reducedMotion: true, volumeCap: 0.25, speakPrompts: false };
    expect((await call('teacher', 'put', `/teacher/students/${aina.id}/sensory-profile`, profile)).status).toBe(204);
    expect((await call('student', 'get', '/student/home')).body.profile).toEqual(profile);
  });

  it('assigns activities in order, and a disabled one disappears (UC8, UC12)', async () => {
    const assignments = [{ pluginId: 'daily-steps', level: 3 }, { pluginId: 'letter-sounds', level: 1 }];
    await call('teacher', 'put', `/teacher/students/${aina.id}/assignments`, { assignments });
    expect((await call('student', 'get', '/student/home')).body.assignments).toEqual(assignments);

    await call('admin', 'patch', '/admin/plugins/daily-steps', { enabled: false });
    expect((await call('student', 'get', '/student/home')).body.assignments).toEqual([assignments[1]]);
    expect((await call('teacher', 'put', `/teacher/students/${aina.id}/assignments`, { assignments })).status).toBe(400);
    await call('admin', 'patch', '/admin/plugins/daily-steps', { enabled: true });
  });

  it('creates an account, then turning it off ends its session at once (UC11)', async () => {
    const teacher = { role: 'teacher', displayName: 'New Teacher', email: 'New@ppdk.demo', password: 'long-enough-1' };
    const created = await call('admin', 'post', '/admin/users', teacher);
    expect(created.status).toBe(201);
    expect(created.body).not.toHaveProperty('secretHash');
    expect((await call('admin', 'post', '/admin/users', teacher)).status).toBe(409);

    const { token } = (await request(app).post('/api/v1/auth/staff-login').send({ email: 'new@ppdk.demo', password: 'long-enough-1' })).body;
    const list = () => request(app).get('/api/v1/teacher/students').set('Authorization', `Bearer ${token}`);
    expect((await list()).status).toBe(200);
    await call('admin', 'patch', `/admin/users/${created.body.id}`, { active: false });
    expect((await list()).status).toBe(401);
  });

  it('does not let an administrator lock themselves out', async () => {
    expect((await call('admin', 'patch', `/admin/users/${DEMO_STAFF.admin.id}`, { active: false })).status).toBe(409);
  });
});

describe('login', () => {
  it('stores passwords and passcodes only as bcrypt hashes', async () => {
    const users = await new DataRepository(connection.db).listUsers();
    expect(users.every((user) => user.secretHash.startsWith('$2'))).toBe(true);
  });

  it('locks picture guessing after five tries, for that child only', async () => {
    const guess = (studentId: string) => request(app).post('/api/v1/auth/picture-login').send({ studentId, icons: ['house', 'house', 'house'] });
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await guess(kavin.id)).status);
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
    expect((await guess(danish.id)).status).toBe(401);
  });
});
