import type { ActivityLog } from '@ppdk/shared-contracts';
import { BigButton } from '../../shared-ui/BigButton';
import { Star, TickIcon } from '../../shared-ui/icons';
import { Badge } from './Badge';

/** UC3. Appears in the same frame as the last answer. */
export function RewardScreen({ log, onDone }: { log: ActivityLog; onDone: () => void }) {
  return (
    <main className="child-screen reward">
      <h1>You did it!</h1>
      <p className="reward-stars" aria-label={`${log.stars} of 3 stars`} role="img">
        {[1, 2, 3].map((n) => (
          <Star key={n} filled={n <= log.stars} size={140} />
        ))}
      </p>
      {log.badges.length > 0 && (
        <section className="reward-badges" aria-label="New badges">
          {log.badges.map((id) => (
            <Badge key={id} id={id} earned />
          ))}
        </section>
      )}
      <BigButton tone="main" icon={<TickIcon />} onClick={onDone}>
        Done
      </BigButton>
    </main>
  );
}
