import { z } from 'zod';
import { LEARNING_DOMAINS } from './IActivityPlugin';

// zod can generate code at run time for speed. The content security policy forbids that, so it is off.
z.config({ jitless: true });

/**
 * One shared definition of an activity log. The tablet builds it, the server
 * validates it, and neither can drift from the other.
 */
export const BADGE_IDS = ['first-activity', 'three-stars', 'kept-trying', 'five-activities', 'all-areas'] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

export const PluginIdSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60);

export const ActivityLogSchema = z
  .object({
    /** Created on the device. The server's upsert is keyed on it. */
    logId: z.uuid(),
    studentId: z.uuid(),
    deviceId: z.uuid(),
    pluginId: PluginIdSchema,
    pluginVersion: z.string().min(1).max(20),
    domain: z.enum(LEARNING_DOMAINS),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    roundsTotal: z.int().min(1).max(50),
    correctFirstTry: z.int().min(0).max(50),
    attempts: z.int().min(1).max(1000),
    hintsUsed: z.int().min(0).max(1000),
    durationMs: z.int().min(0).max(4 * 60 * 60 * 1000),
    stars: z.int().min(1).max(3),
    badges: z.array(z.enum(BADGE_IDS)).max(BADGE_IDS.length),
    completedAt: z.iso.datetime(),
  })
  .refine((log) => log.correctFirstTry <= log.roundsTotal && log.attempts >= log.roundsTotal, {
    message: 'Scores do not add up',
  });

export type ActivityLog = z.infer<typeof ActivityLogSchema>;

export const MAX_BATCH_SIZE = 50;

/** Logs stay unknown here so one bad log is rejected alone, not the whole batch. */
export const SyncRequestSchema = z.object({
  logs: z.array(z.unknown()).min(1).max(MAX_BATCH_SIZE),
});

export interface SyncResponse {
  /** Safely stored, now or on an earlier attempt. The device can mark them synced. */
  syncedIds: string[];
  /** Subset of syncedIds that the server already had. */
  duplicateIds: string[];
  /** Invalid logs. Retrying will not help. */
  rejectedIds: string[];
}
