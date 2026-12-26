import { beforeEach, describe, expect, it } from 'vitest';
import { ActivityLogSchema, type ActivityLog } from '@ppdk/shared-contracts';
import { discoverPlugins } from '../plugin-registry/discoverPlugins';
import { EMPTY_REWARDS, RewardSystemModule } from '../../modules/reward-system/RewardSystemModule';
import { LearningActivityEngine } from './LearningActivityEngine';

const session = {
  studentId: '20000000-0000-4000-8000-000000000001',
  deviceId: '30000000-0000-4000-8000-000000000001',
  pluginId: 'letter-sounds',
  level: 2 as const,
  rewardsSoFar: EMPTY_REWARDS,
  seed: 11,
};

let saved: ActivityLog[];
let clock: number;
let engine: LearningActivityEngine;

beforeEach(() => {
  saved = [];
  clock = Date.parse('2026-12-01T02:00:00Z');
  const sync = { enqueue: async (log: ActivityLog) => void saved.push(log) };
  engine = new LearningActivityEngine({ registry: discoverPlugins(), rewards: new RewardSystemModule(), sync }, () => clock);
});

const rightAnswer = () => engine.getExercise().hintTileIds[0]!;
const wrongAnswer = () => engine.getExercise().tiles.find((tile) => tile.id !== rightAnswer())!.id;

describe('LearningActivityEngine', () => {
  it('returns stars with the last answer and saves one valid log', () => {
    engine.loadActivity(session);
    clock += 42_000;
    let last = engine.respond(rightAnswer());
    while (!last.activityComplete) last = engine.respond(rightAnswer());

    expect(last.completion!.log).toMatchObject({ stars: 3, attempts: 5, hintsUsed: 0, durationMs: 42_000, level: 2 });
    expect(saved).toHaveLength(1);
    expect(ActivityLogSchema.safeParse(saved[0]).success).toBe(true);
  });

  it('gives the result before the save has finished', () => {
    const neverSaves = { enqueue: () => new Promise<void>(() => undefined) };
    engine = new LearningActivityEngine({ registry: discoverPlugins(), rewards: new RewardSystemModule(), sync: neverSaves });
    engine.loadActivity(session);
    let last = engine.respond(rightAnswer());
    while (!last.activityComplete) last = engine.respond(rightAnswer());
    expect(last.completion!.log.stars).toBe(3);
  });

  it('shows a hint after two mistakes and clears it after a right answer', () => {
    engine.loadActivity(session);
    engine.respond(wrongAnswer());
    expect(engine.isHintVisible()).toBe(false);
    engine.respond(wrongAnswer());
    expect(engine.isHintVisible()).toBe(true);
    engine.respond(rightAnswer());
    expect(engine.isHintVisible()).toBe(false);
  });

  it('says so when an activity is not installed on this device', () => {
    expect(() => engine.loadActivity({ ...session, pluginId: 'not-here' })).toThrow('not installed');
  });
});
