import { z } from 'zod';
import { LEARNING_DOMAINS, type LearningDomain, type Level } from './IActivityPlugin';
import { PluginIdSchema, type ActivityLog, type BadgeId } from './TelemetrySchema';

export const ROLES = ['student', 'teacher', 'admin'] as const;
export type Role = (typeof ROLES)[number];

/** The nine pictures on the passcode screen. A passcode is three of them in order. */
export const PASSCODE_ICONS = ['cat', 'ball', 'star', 'tree', 'fish', 'car', 'sun', 'apple', 'house'] as const;
export type PasscodeIcon = (typeof PASSCODE_ICONS)[number];

export const AVATARS = ['rabbit', 'turtle', 'penguin', 'owl', 'elephant', 'whale', 'fox', 'panda'] as const;
export type Avatar = (typeof AVATARS)[number];

export const PasscodeSchema = z.array(z.enum(PASSCODE_ICONS)).length(3);

export const SensoryProfileSchema = z.object({
  highContrast: z.boolean(),
  reducedMotion: z.boolean(),
  /** The loudest any sound may play on the child's device, 0 to 1. */
  volumeCap: z.number().min(0).max(1),
  speakPrompts: z.boolean(),
});
export type SensoryProfile = z.infer<typeof SensoryProfileSchema>;

export const DEFAULT_SENSORY_PROFILE: SensoryProfile = {
  highContrast: false,
  reducedMotion: false,
  volumeCap: 0.6,
  speakPrompts: true,
};

/* ---------- requests ---------- */

export const PictureLoginSchema = z.object({ studentId: z.uuid(), icons: PasscodeSchema });
export const StaffLoginSchema = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) });

const LevelSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export const AssignmentsSchema = z.object({
  assignments: z.array(z.object({ pluginId: PluginIdSchema, level: LevelSchema })).max(50),
});

const Name = z.string().trim().min(1).max(80);
const Password = z.string().min(8, 'Use at least 8 characters').max(72);

export const CreateUserSchema = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('student'),
    displayName: Name,
    avatar: z.enum(AVATARS),
    passcode: PasscodeSchema,
    teacherId: z.uuid().nullable(),
  }),
  z.object({ role: z.literal('teacher'), displayName: Name, email: z.email(), password: Password }),
  z.object({ role: z.literal('admin'), displayName: Name, email: z.email(), password: Password }),
]);
export type CreateUserInput = z.infer<typeof CreateUserSchema>;

export const UpdateUserSchema = z
  .object({
    displayName: Name,
    active: z.boolean(),
    role: z.enum(['teacher', 'admin']),
    teacherId: z.uuid().nullable(),
    avatar: z.enum(AVATARS),
    password: Password,
    passcode: PasscodeSchema,
  })
  .partial();
export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;

export const RegisterPluginSchema = z.object({
  id: PluginIdSchema,
  title: z.string().min(1).max(80),
  description: z.string().max(300),
  domain: z.enum(LEARNING_DOMAINS),
  version: z.string().min(1).max(20),
});
export type RegisterPluginInput = z.infer<typeof RegisterPluginSchema>;
export const EnablePluginSchema = z.object({ enabled: z.boolean() });

/* ---------- responses ---------- */

export interface ChildCard {
  id: string;
  displayName: string;
  avatar: Avatar;
}

export interface SessionUser {
  id: string;
  role: Role;
  displayName: string;
  avatar: Avatar | null;
}

export interface LoginResponse {
  token: string;
  user: SessionUser;
}

export interface Assignment {
  pluginId: string;
  level: Level;
}

/** Everything a tablet needs to run without the server. */
export interface StudentHome {
  profile: SensoryProfile;
  assignments: Assignment[];
  rewards: RewardSummary;
}

export interface RewardSummary {
  totalStars: number;
  activitiesCompleted: number;
  domainsTried: LearningDomain[];
  badges: BadgeId[];
}

export interface StudentOverview extends ChildCard {
  activitiesCompleted: number;
  totalStars: number;
  lastActivityAt: string | null;
}

export interface DomainProgress {
  domain: LearningDomain;
  activities: number;
  /** Share of rounds right on the first try, 0 to 100. null when nothing was played. */
  accuracy: number | null;
}

export interface WeekProgress {
  /** Monday of the week, YYYY-MM-DD. */
  weekStart: string;
  activities: number;
  accuracy: number;
}

export interface DeviceSync {
  deviceId: string;
  lastSyncedAt: string;
}

export interface StudentProgress {
  student: ChildCard;
  totals: { activities: number; stars: number; minutes: number; accuracy: number | null };
  byDomain: DomainProgress[];
  byWeek: WeekProgress[];
  devices: DeviceSync[];
  badges: BadgeId[];
}

export interface ReportData extends StudentProgress {
  generatedAt: string;
  logs: ActivityLog[];
}

export interface PluginRecord extends RegisterPluginInput {
  enabled: boolean;
}

export interface UserRecord {
  id: string;
  role: Role;
  displayName: string;
  email: string | null;
  avatar: Avatar | null;
  teacherId: string | null;
  active: boolean;
}

export interface ApiError {
  error: string;
}
