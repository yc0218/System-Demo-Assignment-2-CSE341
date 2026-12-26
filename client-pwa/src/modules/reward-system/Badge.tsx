import type { BadgeId } from '@ppdk/shared-contracts';
import { BADGES } from './RewardSystemModule';

const MARKS: Record<BadgeId, string> = {
  'first-activity': 'M34 28 40 24v32M32 56h16',
  'three-stars': 'M40 20l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1zM24 56h32',
  'kept-trying': 'M54 33a16 16 0 1 0 2 11M56 22v12H44',
  'five-activities': 'M50 24H33l-2 14c12-5 21 1 19 10-2 9-14 11-20 4',
  'all-areas': 'M40 22v36M24 31l32 18M24 49l32-18',
};

/** Each badge has its own mark and outline, so it can be told apart without colour or reading. */
export function Badge({ id, earned }: { id: BadgeId; earned: boolean }) {
  return (
    <figure className={`badge ${earned ? 'badge-earned' : ''}`}>
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r="36" />
        {earned && <path d={MARKS[id]} />}
      </svg>
      <figcaption>{earned ? BADGES[id].title : BADGES[id].howTo}</figcaption>
    </figure>
  );
}
