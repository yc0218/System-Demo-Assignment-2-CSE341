import {
  DEFAULT_SENSORY_PROFILE,
  LEARNING_DOMAINS,
  type Assignment,
  type PluginRecord,
  type ReportData,
  type SensoryProfile,
  type StudentHome,
  type StudentOverview,
  type StudentProgress,
} from '@ppdk/shared-contracts';
import type { AccuracyRow, DataRepository, User } from '../models/DataRepository';
import type { TokenClaims } from './AuthService';
import { ServiceError } from './errors';

export class ProgressTrackerService {
  constructor(private readonly repository: DataRepository) {}

  /* ---------- the child's device ---------- */

  async getStudentHome(studentId: string): Promise<StudentHome> {
    const [profile, assignments, domains, totalStars, badges] = await Promise.all([
      this.repository.findSensoryProfile(studentId),
      this.repository.listAssignments(studentId),
      this.repository.countLogsByDomain(studentId),
      this.repository.totalStars(studentId),
      this.repository.listBadges(studentId),
    ]);
    return {
      profile: profile ?? DEFAULT_SENSORY_PROFILE,
      assignments,
      rewards: {
        totalStars,
        badges,
        activitiesCompleted: total(domains, 'activities'),
        domainsTried: domains.map((row) => row.domain),
      },
    };
  }

  /* ---------- UC9 and UC10: progress and reports ---------- */

  async listStudents(viewer: TokenClaims): Promise<StudentOverview[]> {
    const students = await this.repository.listUsers({ role: 'student', active: true, teacherId: viewer.sub });
    return Promise.all(
      students.map(async (student) => {
        const [domains, totalStars, lastActivityAt] = await Promise.all([
          this.repository.countLogsByDomain(student.id),
          this.repository.totalStars(student.id),
          this.repository.lastActivityAt(student.id),
        ]);
        return { ...toChildCard(student), activitiesCompleted: total(domains, 'activities'), totalStars, lastActivityAt };
      }),
    );
  }

  async aggregateProgress(viewer: TokenClaims, studentId: string): Promise<StudentProgress> {
    const student = await this.requireOwnStudent(viewer, studentId);
    const [domains, weeks, stars, badges, devices] = await Promise.all([
      this.repository.countLogsByDomain(studentId),
      this.repository.countLogsByWeek(studentId),
      this.repository.totalStars(studentId),
      this.repository.listBadges(studentId),
      this.repository.listDeviceSyncs(studentId),
    ]);
    return {
      student: toChildCard(student),
      totals: {
        activities: total(domains, 'activities'),
        stars,
        minutes: Math.round(total(domains, 'durationMs') / 60_000),
        accuracy: accuracy({
          activities: 0,
          roundsTotal: total(domains, 'roundsTotal'),
          correctFirstTry: total(domains, 'correctFirstTry'),
        }),
      },
      byDomain: LEARNING_DOMAINS.map((domain) => {
        const row = domains.find((item) => item.domain === domain);
        return { domain, activities: row?.activities ?? 0, accuracy: row ? accuracy(row) : null };
      }),
      byWeek: weeks.map((row) => ({ weekStart: row.weekStart, activities: row.activities, accuracy: accuracy(row)! })),
      devices,
      badges,
    };
  }

  async getReportData(viewer: TokenClaims, studentId: string): Promise<ReportData> {
    const progress = await this.aggregateProgress(viewer, studentId);
    return { ...progress, generatedAt: new Date().toISOString(), logs: await this.repository.listLogs(studentId) };
  }

  /* ---------- UC7: sensory profile ---------- */

  async getSensoryProfile(viewer: TokenClaims, studentId: string): Promise<SensoryProfile> {
    await this.requireOwnStudent(viewer, studentId);
    return (await this.repository.findSensoryProfile(studentId)) ?? DEFAULT_SENSORY_PROFILE;
  }

  async saveSensoryProfile(viewer: TokenClaims, studentId: string, profile: SensoryProfile): Promise<void> {
    await this.requireOwnStudent(viewer, studentId);
    await this.repository.saveSensoryProfile(studentId, profile);
  }

  /* ---------- UC8: assignments ---------- */

  async listAssignablePlugins(): Promise<PluginRecord[]> {
    return (await this.repository.listPlugins()).filter((plugin) => plugin.enabled);
  }

  async getAssignments(viewer: TokenClaims, studentId: string): Promise<Assignment[]> {
    await this.requireOwnStudent(viewer, studentId);
    return this.repository.listAssignments(studentId);
  }

  async saveAssignments(viewer: TokenClaims, studentId: string, assignments: Assignment[]): Promise<void> {
    await this.requireOwnStudent(viewer, studentId);
    const allowed = new Set((await this.listAssignablePlugins()).map((plugin) => plugin.id));
    const ids = assignments.map((item) => item.pluginId);
    if (new Set(ids).size !== ids.length) throw new ServiceError(400, 'An activity can only be assigned once');
    if (ids.some((id) => !allowed.has(id))) throw new ServiceError(400, 'One of those activities is not enabled');
    await this.repository.replaceAssignments(studentId, assignments);
  }

  /** A teacher sees only the children assigned to them. */
  private async requireOwnStudent(viewer: TokenClaims, studentId: string): Promise<User> {
    const student = await this.repository.findUser(studentId);
    if (student?.role !== 'student' || student.teacherId !== viewer.sub) {
      throw new ServiceError(403, 'This child is not in your class');
    }
    return student;
  }
}

function toChildCard(student: User) {
  return { id: student.id, displayName: student.displayName, avatar: student.avatar! };
}

function accuracy(row: AccuracyRow): number | null {
  return row.roundsTotal === 0 ? null : Math.round((row.correctFirstTry / row.roundsTotal) * 100);
}

function total<K extends string>(rows: Record<K, number>[], key: K): number {
  return rows.reduce((sum, row) => sum + row[key], 0);
}
