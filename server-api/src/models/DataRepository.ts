import { and, asc, count, desc, eq, inArray, max, sql, sum } from 'drizzle-orm';
import type {
  ActivityLog,
  Assignment,
  BadgeId,
  DeviceSync,
  LearningDomain,
  PluginRecord,
  RegisterPluginInput,
  Role,
  SensoryProfile,
} from '@ppdk/shared-contracts';
import type { Database } from './database';
import { activityLogs, assignments, plugins, rewards, sensoryProfiles, users } from './schema';

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export interface AccuracyRow {
  activities: number;
  roundsTotal: number;
  correctFirstTry: number;
}

/** The only place in the system that talks to the database. */
export class DataRepository {
  constructor(private readonly db: Database) {}

  /* ---------- users ---------- */

  async findUser(id: string): Promise<User | undefined> {
    return (await this.db.select().from(users).where(eq(users.id, id)))[0];
  }

  async findUserByEmail(email: string): Promise<User | undefined> {
    return (await this.db.select().from(users).where(eq(users.email, email)))[0];
  }

  listUsers(filter: { role?: Role; teacherId?: string; active?: boolean } = {}): Promise<User[]> {
    return this.db
      .select()
      .from(users)
      .where(
        and(
          filter.role ? eq(users.role, filter.role) : undefined,
          filter.teacherId ? eq(users.teacherId, filter.teacherId) : undefined,
          filter.active === undefined ? undefined : eq(users.active, filter.active),
        ),
      )
      .orderBy(asc(users.role), asc(users.displayName));
  }

  async insertUser(user: NewUser): Promise<User> {
    return (await this.db.insert(users).values(user).returning())[0]!;
  }

  async updateUser(id: string, changes: Partial<NewUser>): Promise<User | undefined> {
    if (Object.keys(changes).length === 0) return this.findUser(id);
    return (await this.db.update(users).set(changes).where(eq(users.id, id)).returning())[0];
  }

  /* ---------- sensory profiles ---------- */

  async findSensoryProfile(studentId: string): Promise<SensoryProfile | undefined> {
    const [row] = await this.db.select().from(sensoryProfiles).where(eq(sensoryProfiles.studentId, studentId));
    if (!row) return undefined;
    const { highContrast, reducedMotion, speakPrompts } = row;
    return { highContrast, reducedMotion, speakPrompts, volumeCap: Math.round(row.volumeCap * 100) / 100 };
  }

  async saveSensoryProfile(studentId: string, profile: SensoryProfile): Promise<void> {
    await this.db
      .insert(sensoryProfiles)
      .values({ studentId, ...profile })
      .onConflictDoUpdate({ target: sensoryProfiles.studentId, set: profile });
  }

  /* ---------- plug-ins and assignments ---------- */

  listPlugins(): Promise<PluginRecord[]> {
    return this.db.select().from(plugins).orderBy(asc(plugins.domain), asc(plugins.title));
  }

  async savePlugin(plugin: RegisterPluginInput): Promise<void> {
    const { title, description, domain, version } = plugin;
    await this.db.insert(plugins).values(plugin).onConflictDoUpdate({ target: plugins.id, set: { title, description, domain, version } });
  }

  async setPluginEnabled(id: string, enabled: boolean): Promise<boolean> {
    const rows = await this.db.update(plugins).set({ enabled }).where(eq(plugins.id, id)).returning();
    return rows.length > 0;
  }

  /** Only enabled plug-ins reach the child. */
  listAssignments(studentId: string): Promise<Assignment[]> {
    return this.db
      .select({ pluginId: assignments.pluginId, level: assignments.level })
      .from(assignments)
      .innerJoin(plugins, eq(plugins.id, assignments.pluginId))
      .where(and(eq(assignments.studentId, studentId), eq(plugins.enabled, true)))
      .orderBy(asc(assignments.position));
  }

  async replaceAssignments(studentId: string, list: Assignment[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(assignments).where(eq(assignments.studentId, studentId));
      if (list.length > 0) {
        await tx.insert(assignments).values(list.map((item, position) => ({ ...item, studentId, position })));
      }
    });
  }

  /* ---------- activity logs and rewards ---------- */

  /** INSERT ... ON CONFLICT DO NOTHING. Returns the ids that were new. */
  async upsertLogs(logs: ActivityLog[]): Promise<string[]> {
    if (logs.length === 0) return [];
    return this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(activityLogs)
        .values(logs.map(({ stars: _stars, badges: _badges, ...log }) => ({ ...log, completedAt: new Date(log.completedAt) })))
        .onConflictDoNothing({ target: activityLogs.logId })
        .returning({ logId: activityLogs.logId });
      const newIds = new Set(inserted.map((row) => row.logId));
      const newRewards = logs.filter((log) => newIds.has(log.logId));
      if (newRewards.length > 0) {
        await tx
          .insert(rewards)
          .values(newRewards.map(({ logId, studentId, stars, badges }) => ({ logId, studentId, stars, badges })));
      }
      return [...newIds];
    });
  }

  /** Which of these ids are stored for this student? */
  async findStoredLogIds(studentId: string, ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ logId: activityLogs.logId })
      .from(activityLogs)
      .where(and(eq(activityLogs.studentId, studentId), inArray(activityLogs.logId, ids)));
    return rows.map((row) => row.logId);
  }

  async listLogs(studentId: string): Promise<ActivityLog[]> {
    const rows = await this.db
      .select()
      .from(activityLogs)
      .innerJoin(rewards, eq(rewards.logId, activityLogs.logId))
      .where(eq(activityLogs.studentId, studentId))
      .orderBy(desc(activityLogs.completedAt));
    return rows.map(({ activity_logs: { receivedAt: _receivedAt, ...log }, rewards: reward }) => ({
      ...log,
      completedAt: log.completedAt.toISOString(),
      stars: reward.stars,
      badges: reward.badges,
    }));
  }

  async totalStars(studentId: string): Promise<number> {
    const [row] = await this.db.select({ stars: sum(rewards.stars) }).from(rewards).where(eq(rewards.studentId, studentId));
    return Number(row?.stars ?? 0);
  }

  async listBadges(studentId: string): Promise<BadgeId[]> {
    const rows = await this.db.select({ badges: rewards.badges }).from(rewards).where(eq(rewards.studentId, studentId));
    return [...new Set(rows.flatMap((row) => row.badges))];
  }

  async countLogsByDomain(studentId: string): Promise<(AccuracyRow & { domain: LearningDomain; durationMs: number })[]> {
    const rows = await this.db
      .select({
        domain: activityLogs.domain,
        activities: count(),
        roundsTotal: sum(activityLogs.roundsTotal),
        correctFirstTry: sum(activityLogs.correctFirstTry),
        durationMs: sum(activityLogs.durationMs),
      })
      .from(activityLogs)
      .where(eq(activityLogs.studentId, studentId))
      .groupBy(activityLogs.domain);
    return rows.map((row) => ({
      domain: row.domain,
      activities: row.activities,
      roundsTotal: Number(row.roundsTotal),
      correctFirstTry: Number(row.correctFirstTry),
      durationMs: Number(row.durationMs),
    }));
  }

  async countLogsByWeek(studentId: string): Promise<(AccuracyRow & { weekStart: string })[]> {
    const week = sql<string>`to_char(date_trunc('week', ${activityLogs.completedAt} AT TIME ZONE 'Asia/Kuala_Lumpur'), 'YYYY-MM-DD')`;
    const rows = await this.db
      .select({
        weekStart: week.as('week_start'),
        activities: count(),
        roundsTotal: sum(activityLogs.roundsTotal),
        correctFirstTry: sum(activityLogs.correctFirstTry),
      })
      .from(activityLogs)
      .where(eq(activityLogs.studentId, studentId))
      .groupBy(sql`1`)
      .orderBy(sql`1`);
    return rows.map((row) => ({
      weekStart: row.weekStart,
      activities: row.activities,
      roundsTotal: Number(row.roundsTotal),
      correctFirstTry: Number(row.correctFirstTry),
    }));
  }

  async lastActivityAt(studentId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ at: max(activityLogs.completedAt) })
      .from(activityLogs)
      .where(eq(activityLogs.studentId, studentId));
    return row?.at?.toISOString() ?? null;
  }

  async listDeviceSyncs(studentId: string): Promise<DeviceSync[]> {
    const rows = await this.db
      .select({ deviceId: activityLogs.deviceId, at: max(activityLogs.receivedAt) })
      .from(activityLogs)
      .where(eq(activityLogs.studentId, studentId))
      .groupBy(activityLogs.deviceId)
      .orderBy(desc(max(activityLogs.receivedAt)));
    return rows.map((row) => ({ deviceId: row.deviceId, lastSyncedAt: row.at!.toISOString() }));
  }
}
