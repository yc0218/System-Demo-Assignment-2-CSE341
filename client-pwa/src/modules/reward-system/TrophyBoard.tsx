import { BADGE_IDS, type RewardSummary } from '@ppdk/shared-contracts';
import { BigButton } from '../../shared-ui/BigButton';
import { BackIcon, Star } from '../../shared-ui/icons';
import { Badge } from './Badge';

/** UC4. Reads the copy on the device, so it opens offline. */
export function TrophyBoard({ rewards, onBack }: { rewards: RewardSummary; onBack: () => void }) {
  return (
    <main className="child-screen trophies">
      <header className="child-bar">
        <BigButton icon={<BackIcon />} onClick={onBack}>
          Back
        </BigButton>
      </header>
      <h1>
        <Star filled size={88} />
        <span>
          {rewards.totalStars} {rewards.totalStars === 1 ? 'star' : 'stars'}
        </span>
      </h1>
      <ul className="badge-shelf">
        {BADGE_IDS.map((id) => (
          <li key={id}>
            <Badge id={id} earned={rewards.badges.includes(id)} />
          </li>
        ))}
      </ul>
    </main>
  );
}
