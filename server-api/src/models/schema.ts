import { boolean, integer, jsonb, pgTable, primaryKey, real, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { Avatar, BadgeId, LearningDomain, Level, Role } from '@ppdk/shared-contracts';

/* Drizzle ORM entities. The SQL that creates these tables is in ../migrations. */

export const users = pgTable('users', {
  id: uuid('id').primaryKey(),
  role: text('role').$type<Role>().notNull(),
  displayName: text('display_name').notNull(),
  email: text('email').unique(),
  secretHash: text('secret_hash').notNull(),
  avatar: text('avatar').$type<Avatar>(),
  teacherId: uuid('teacher_id'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sensoryProfiles = pgTable('sensory_profiles', {
  studentId: uuid('student_id').primaryKey(),
  highContrast: boolean('high_contrast').notNull(),
  reducedMotion: boolean('reduced_motion').notNull(),
  volumeCap: real('volume_cap').notNull(),
  speakPrompts: boolean('speak_prompts').notNull(),
});

export const plugins = pgTable('plugins', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  domain: text('domain').$type<LearningDomain>().notNull(),
  version: text('version').notNull(),
  enabled: boolean('enabled').notNull().default(true),
});

export const assignments = pgTable(
  'assignments',
  {
    studentId: uuid('student_id').notNull(),
    pluginId: text('plugin_id').notNull(),
    level: integer('level').$type<Level>().notNull(),
    position: integer('position').notNull(),
  },
  (table) => [primaryKey({ columns: [table.studentId, table.pluginId] })],
);

export const activityLogs = pgTable('activity_logs', {
  logId: uuid('log_id').primaryKey(),
  studentId: uuid('student_id').notNull(),
  deviceId: uuid('device_id').notNull(),
  pluginId: text('plugin_id').notNull(),
  pluginVersion: text('plugin_version').notNull(),
  domain: text('domain').$type<LearningDomain>().notNull(),
  level: integer('level').$type<Level>().notNull(),
  roundsTotal: integer('rounds_total').notNull(),
  correctFirstTry: integer('correct_first_try').notNull(),
  attempts: integer('attempts').notNull(),
  hintsUsed: integer('hints_used').notNull(),
  durationMs: integer('duration_ms').notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }).notNull(),
  receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
});

export const rewards = pgTable('rewards', {
  logId: uuid('log_id').primaryKey(),
  studentId: uuid('student_id').notNull(),
  stars: integer('stars').notNull(),
  badges: jsonb('badges').$type<BadgeId[]>().notNull(),
});
