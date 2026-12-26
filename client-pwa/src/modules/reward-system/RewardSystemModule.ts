import {
  LEARNING_DOMAINS,
  type ActivityLog,
  type BadgeId,
  type CompletionMetrics,
  type PluginManifest,
  type RewardSummary,
} from '@ppdk/shared-contracts';
import { playCue } from '../../shared-ui/audio';

export const EMPTY_REWARDS: RewardSummary = { totalStars: 0, activitiesCompleted: 0, domainsTried: [], badges: [] };

export const BADGES: Record<BadgeId, { title: string; howTo: string }> = {
  'first-activity': { title: 'First activity', howTo: 'Finish one activity' },
  'three-stars': { title: 'Three stars', howTo: 'Get three stars' },
  'kept-trying': { title: 'Kept trying', howTo: 'Finish after a mistake' },
  'five-activities': { title: 'Five activities', howTo: 'Finish five activities' },
  'all-areas': { title: 'Tried everything', howTo: 'Try all five areas' },
};

/** Every rule runs on the device, so a reward never waits for the network. */
export class RewardSystemModule {
  /** Finishing always earns a star. There is no way to end with nothing. */
  calculateStars({ correctFirstTry, roundsTotal }: CompletionMetrics): 1 | 2 | 3 {
    const share = correctFirstTry / roundsTotal;
    return share >= 0.8 ? 3 : share >= 0.5 ? 2 : 1;
  }

  /** Badges the child did not have before this activity. */
  awardBadges(
    before: RewardSummary,
    { stars, metrics, manifest }: { stars: number; metrics: CompletionMetrics; manifest: PluginManifest },
  ): BadgeId[] {
    const domains = new Set([...before.domainsTried, manifest.domain]);
    const completed = before.activitiesCompleted + 1;
    const earned: Record<BadgeId, boolean> = {
      'first-activity': true,
      'three-stars': stars === 3,
      'kept-trying': metrics.correctFirstTry < metrics.roundsTotal,
      'five-activities': completed >= 5,
      'all-areas': LEARNING_DOMAINS.every((domain) => domains.has(domain)),
    };
    return (Object.keys(earned) as BadgeId[]).filter((id) => earned[id] && !before.badges.includes(id));
  }

  playCelebration(volumeCap: number): number | null {
    return playCue('celebrate', volumeCap);
  }
}

/** Adds finished activities to a summary. Used to include results the server has not seen yet. */
export function addToRewards(summary: RewardSummary, logs: ActivityLog[]): RewardSummary {
  return logs.reduce<RewardSummary>(
    (total, log) => ({
      totalStars: total.totalStars + log.stars,
      activitiesCompleted: total.activitiesCompleted + 1,
      domainsTried: [...new Set([...total.domainsTried, log.domain])],
      badges: [...new Set([...total.badges, ...log.badges])],
    }),
    summary,
  );
}
