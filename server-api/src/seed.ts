import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import {
  LEARNING_DOMAINS,
  seededRandom,
  type ActivityLog,
  type Avatar,
  type BadgeId,
  type LearningDomain,
  type PasscodeIcon,
  type RegisterPluginInput,
  type SensoryProfile,
} from '@ppdk/shared-contracts';
import type { DataRepository } from './models/DataRepository';

/*
 * Invented people and results for the demonstration. No real child is in here.
 * A real centre sets SEED_DEMO=false and names its first administrator in .env.
 */
export const DEMO_STAFF = {
  teacher: { id: '10000000-0000-4000-8000-000000000001', name: 'Cikgu Farah', email: 'farah@ppdk.demo', password: 'teacher-demo-1' },
  otherTeacher: { id: '10000000-0000-4000-8000-000000000002', name: 'Cikgu Lim', email: 'lim@ppdk.demo', password: 'teacher-demo-2' },
  admin: { id: '10000000-0000-4000-8000-000000000003', name: 'Puan Rohani', email: 'admin@ppdk.demo', password: 'admin-demo-1' },
} as const;

interface DemoChild {
  id: string;
  name: string;
  avatar: Avatar;
  teacherId: string;
  passcode: PasscodeIcon[];
  profile: SensoryProfile;
  /** First-try accuracy at the start and end of the invented six weeks. A child without one is new. */
  growth?: [from: number, to: number];
  strongest?: LearningDomain;
}

const child = (n: number, details: Omit<DemoChild, 'id'>): DemoChild => ({
  id: `20000000-0000-4000-8000-00000000000${n}`,
  ...details,
});

export const DEMO_CHILDREN: DemoChild[] = [
  child(1, {
    name: 'Aina', avatar: 'rabbit', teacherId: DEMO_STAFF.teacher.id, passcode: ['cat', 'star', 'ball'],
    profile: { highContrast: false, reducedMotion: false, volumeCap: 0.6, speakPrompts: true },
    growth: [0.45, 0.85], strongest: 'numeracy',
  }),
  child(2, {
    name: 'Danish', avatar: 'turtle', teacherId: DEMO_STAFF.teacher.id, passcode: ['sun', 'sun', 'fish'],
    profile: { highContrast: true, reducedMotion: true, volumeCap: 0.2, speakPrompts: true },
    growth: [0.35, 0.6], strongest: 'cognitive',
  }),
  child(3, {
    name: 'Mei Xin', avatar: 'penguin', teacherId: DEMO_STAFF.teacher.id, passcode: ['tree', 'house', 'car'],
    profile: { highContrast: false, reducedMotion: true, volumeCap: 0.4, speakPrompts: true },
    growth: [0.6, 0.9], strongest: 'literacy',
  }),
  child(4, {
    name: 'Kavin', avatar: 'owl', teacherId: DEMO_STAFF.otherTeacher.id, passcode: ['apple', 'car', 'cat'],
    profile: { highContrast: false, reducedMotion: false, volumeCap: 0.5, speakPrompts: false },
    growth: [0.5, 0.7], strongest: 'communication',
  }),
  child(5, {
    name: 'Sofia', avatar: 'fox', teacherId: DEMO_STAFF.teacher.id, passcode: ['fish', 'star', 'star'],
    profile: { highContrast: false, reducedMotion: false, volumeCap: 0.6, speakPrompts: true },
  }),
];

/** The five plug-ins from Assignment 1. A later one is registered by the admin (UC12). */
export const CORE_PLUGINS: RegisterPluginInput[] = [
  { id: 'letter-sounds', title: 'First letters', description: 'Find the picture that starts with a letter.', domain: 'literacy', version: '1.0.0' },
  { id: 'fruit-counting', title: 'Fruit basket', description: 'Count fruit into a basket.', domain: 'numeracy', version: '1.0.0' },
  { id: 'what-comes-next', title: 'What comes next?', description: 'Finish a picture pattern.', domain: 'cognitive', version: '1.0.0' },
  { id: 'how-do-they-feel', title: 'How do they feel?', description: 'Match a face to a situation.', domain: 'communication', version: '1.0.0' },
  { id: 'daily-steps', title: 'Step by step', description: 'Put a daily routine in order.', domain: 'life-social-skills', version: '1.0.0' },
];

const DAY = 24 * 60 * 60 * 1000;

function historyFor(childInfo: DemoChild, index: number): ActivityLog[] {
  if (!childInfo.growth) return [];
  const [from, to] = childInfo.growth;
  const random = seededRandom(300 + index);
  const deviceId = randomUUID();
  const logs: ActivityLog[] = [];
  const earned = new Set<BadgeId>();
  for (let day = 41; day >= 1; day--) {
    const when = new Date(Date.now() - day * DAY);
    if (when.getUTCDay() === 0 || when.getUTCDay() === 6 || random() < 0.35) continue;
    const plugin = CORE_PLUGINS[Math.floor(random() * CORE_PLUGINS.length)]!;
    const skill = from + (to - from) * (1 - day / 41) + (plugin.domain === childInfo.strongest ? 0.12 : -0.04);
    const roundsTotal = 5;
    let correctFirstTry = 0;
    for (let i = 0; i < roundsTotal; i++) if (random() < skill) correctFirstTry++;
    const attempts = roundsTotal + (roundsTotal - correctFirstTry) + Math.floor(random() * 2);
    // Same rules as RewardSystemModule in the client.
    const stars = correctFirstTry >= 4 ? 3 : correctFirstTry === 3 ? 2 : 1;
    const domains = new Set([...logs.map((log) => log.domain), plugin.domain]);
    const reached: [BadgeId, boolean][] = [
      ['first-activity', true],
      ['three-stars', stars === 3],
      ['kept-trying', correctFirstTry < roundsTotal],
      ['five-activities', logs.length >= 4],
      ['all-areas', domains.size === LEARNING_DOMAINS.length],
    ];
    const badges = reached.filter(([id, done]) => done && !earned.has(id)).map(([id]) => id);
    badges.forEach((id) => earned.add(id));
    logs.push({
      logId: randomUUID(), studentId: childInfo.id, deviceId, pluginId: plugin.id, pluginVersion: plugin.version,
      domain: plugin.domain, level: day > 20 ? 1 : 2, roundsTotal, correctFirstTry, attempts,
      hintsUsed: Math.max(0, roundsTotal - correctFirstTry - 2),
      durationMs: Math.round(60_000 + random() * 90_000),
      stars,
      badges,
      completedAt: when.toISOString(),
    });
  }
  return logs;
}

export async function seedDemoData(repository: DataRepository, bcryptRounds = 10): Promise<void> {
  if ((await repository.listUsers()).length > 0) return;
  for (const [key, staff] of Object.entries(DEMO_STAFF)) {
    await repository.insertUser({
      id: staff.id, role: key === 'admin' ? 'admin' : 'teacher', displayName: staff.name, email: staff.email,
      secretHash: await bcrypt.hash(staff.password, bcryptRounds),
    });
  }
  for (const plugin of CORE_PLUGINS) await repository.savePlugin(plugin);
  const order: LearningDomain[] = ['numeracy', 'literacy', 'cognitive', 'communication', 'life-social-skills'];
  for (const [index, item] of DEMO_CHILDREN.entries()) {
    await repository.insertUser({
      id: item.id, role: 'student', displayName: item.name, avatar: item.avatar, teacherId: item.teacherId,
      secretHash: await bcrypt.hash(item.passcode.join('-'), bcryptRounds),
    });
    await repository.saveSensoryProfile(item.id, item.profile);
    await repository.replaceAssignments(
      item.id,
      order.map((domain) => ({ pluginId: CORE_PLUGINS[LEARNING_DOMAINS.indexOf(domain)]!.id, level: 1 as const })),
    );
    await repository.upsertLogs(historyFor(item, index));
  }
}
