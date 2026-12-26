import { describe, expect, it } from 'vitest';
import type { PluginManifest, RewardSummary } from '@ppdk/shared-contracts';
import { EMPTY_REWARDS, RewardSystemModule } from './RewardSystemModule';

const rewards = new RewardSystemModule();
const metrics = (correctFirstTry: number) => ({ roundsTotal: 5, roundsCompleted: 5, correctFirstTry, attempts: 8 });
const manifest = { domain: 'literacy' } as PluginManifest;

describe('RewardSystemModule', () => {
  it('always gives at least one star for finishing', () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => rewards.calculateStars(metrics(n)))).toEqual([1, 1, 1, 2, 3, 3]);
  });

  it('rewards effort after a mistake', () => {
    expect(rewards.awardBadges(EMPTY_REWARDS, { stars: 1, metrics: metrics(1), manifest })).toEqual(['first-activity', 'kept-trying']);
  });

  it('gives each badge once', () => {
    const before: RewardSummary = {
      totalStars: 9,
      activitiesCompleted: 4,
      domainsTried: ['numeracy', 'cognitive', 'communication', 'life-social-skills'],
      badges: ['first-activity', 'three-stars'],
    };
    expect(rewards.awardBadges(before, { stars: 3, metrics: metrics(5), manifest })).toEqual(['five-activities', 'all-areas']);
  });
});
