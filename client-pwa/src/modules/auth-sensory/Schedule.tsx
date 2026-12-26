import { useSyncExternalStore } from 'react';
import type { Assignment, SessionUser, StudentHome } from '@ppdk/shared-contracts';
import type { PluginRegistry } from '../../core/plugin-registry/PluginRegistry';
import { BigButton } from '../../shared-ui/BigButton';
import { DoorIcon, SavedIcon, Star, TickIcon } from '../../shared-ui/icons';
import { picture } from '../../shared-ui/pictures';
import type { OfflineSyncManager } from '../offline-sync/OfflineSyncManager';

interface Props {
  child: SessionUser;
  home: StudentHome;
  registry: PluginRegistry;
  doneToday: ReadonlySet<string>;
  sync: OfflineSyncManager;
  saveFailed: boolean;
  onPlay: (assignment: Assignment) => void;
  onTrophies: () => void;
  onFinish: () => void;
}

/**
 * A "now and next" board, the picture schedule many special education
 * classrooms already use on the wall. One big card says what to do now.
 */
export function Schedule({ child, home, registry, doneToday, sync, saveFailed, onPlay, onTrophies, onFinish }: Props) {
  const { pending } = useSyncExternalStore(sync.subscribe, sync.getStatus);
  const items = home.assignments.flatMap((assignment) => {
    const plugin = registry.getPlugin(assignment.pluginId);
    return plugin ? [{ assignment, manifest: plugin.manifest, done: doneToday.has(assignment.pluginId) }] : [];
  });
  const now = items.find((item) => !item.done);

  return (
    <main className="child-screen schedule">
      <header className="child-bar">
        <p className="hello">
          <img src={picture(child.avatar ?? 'rabbit')} alt="" /> {child.displayName}
        </p>
        {pending > 0 && (
          <p className="saved-here">
            <SavedIcon size={26} /> {pending} saved on this tablet
          </p>
        )}
        <BigButton icon={<Star filled size={36} />} onClick={onTrophies} aria-label={`My stars, ${home.rewards.totalStars}`}>
          {home.rewards.totalStars}
        </BigButton>
        <BigButton icon={<DoorIcon />} onClick={onFinish}>
          Finish
        </BigButton>
      </header>
      {saveFailed && <p className="notice">This tablet could not save the last activity. Please tell a teacher.</p>}

      {now ? (
        <section className="now">
          <h1>Now</h1>
          <button type="button" className={`now-card domain-${now.manifest.domain}`} onClick={() => onPlay(now.assignment)}>
            <img src={now.manifest.icon} alt="" />
            <span className="now-title">{now.manifest.title}</span>
            <span className="now-start">Start</span>
          </button>
        </section>
      ) : (
        <section className="now">
          <h1>{items.length > 0 ? 'All done today' : 'Nothing to do yet'}</h1>
          <p>{items.length > 0 ? 'You can play any of these again.' : 'Your teacher will choose an activity for you.'}</p>
        </section>
      )}

      {items.length > 0 && (
        <nav className="strip" aria-label="Today’s activities">
          <ol>
            {items.map((item) => (
              <li key={item.manifest.id}>
                <button
                  type="button"
                  className={`strip-card ${item === now ? 'strip-now' : ''} ${item.done ? 'strip-done' : ''}`}
                  aria-label={`${item.manifest.title}${item.done ? ', done' : ''}`}
                  onClick={() => onPlay(item.assignment)}
                >
                  <img src={item.manifest.icon} alt="" />
                  <span>{item.manifest.title}</span>
                  {item.done && (
                    <span className="strip-tick">
                      <TickIcon size={26} />
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}
    </main>
  );
}
