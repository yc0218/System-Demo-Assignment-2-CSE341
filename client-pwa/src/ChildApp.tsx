import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SENSORY_PROFILE, type Assignment, type SessionUser, type StudentHome } from '@ppdk/shared-contracts';
import type { Services } from './app-services';
import { ActivityPlayer } from './core/engine/ActivityPlayer';
import type { Completion } from './core/engine/LearningActivityEngine';
import { applySensoryProfile } from './modules/auth-sensory/AuthAndSensoryModule';
import { Schedule } from './modules/auth-sensory/Schedule';
import { addToRewards, EMPTY_REWARDS } from './modules/reward-system/RewardSystemModule';
import { TrophyBoard } from './modules/reward-system/TrophyBoard';

type Screen = { name: 'schedule' } | { name: 'trophies' } | { name: 'activity'; assignment: Assignment };

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

export function ChildApp({ child, services, onLogout }: { child: SessionUser; services: Services; onLogout: () => void }) {
  const { auth, engine, registry, rewards, store, sync, deviceId } = services;
  const [home, setHome] = useState<StudentHome>();
  const [doneToday, setDoneToday] = useState<ReadonlySet<string>>(new Set());
  const [screen, setScreen] = useState<Screen>({ name: 'schedule' });
  const [saveFailed, setSaveFailed] = useState(false);

  /** Shows the copy on the device first, then the server's version if it answers. */
  const load = useCallback(async () => {
    const cached = await auth.cachedHome(child.id);
    if (cached) setHome(cached);
    const logs = await store.logsFor(child.id);
    setDoneToday(new Set(logs.filter((log) => isToday(log.completedAt)).map((log) => log.pluginId)));
    await sync.flushQueue();
    const fresh = await auth.refreshHome(child.id);
    if (fresh || !cached) setHome(fresh ?? { profile: DEFAULT_SENSORY_PROFILE, assignments: [], rewards: EMPTY_REWARDS });
  }, [auth, child.id, store, sync]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const profile = home?.profile;
  useEffect(() => {
    applySensoryProfile(profile ?? null);
    return () => applySensoryProfile(null);
  }, [profile]);

  if (!home) return <p className="loading">Opening…</p>;

  function finishActivity({ log, saved }: Completion) {
    const updated = { ...home!, rewards: addToRewards(home!.rewards, [log]) };
    setHome(updated);
    setDoneToday((done) => new Set(done).add(log.pluginId));
    saved.then(() => store.saveHome(child.id, updated)).catch(() => setSaveFailed(true));
  }

  const backToSchedule = () => setScreen({ name: 'schedule' });

  if (screen.name === 'activity') {
    return (
      <ActivityPlayer
        engine={engine}
        session={{ studentId: child.id, deviceId, ...screen.assignment, rewardsSoFar: home.rewards }}
        profile={home.profile}
        onCelebrate={() => rewards.playCelebration(home.profile.volumeCap)}
        onComplete={finishActivity}
        onLeave={backToSchedule}
      />
    );
  }
  if (screen.name === 'trophies') return <TrophyBoard rewards={home.rewards} onBack={backToSchedule} />;
  return (
    <Schedule
      child={child}
      home={home}
      registry={registry}
      doneToday={doneToday}
      sync={sync}
      saveFailed={saveFailed}
      onPlay={(assignment) => setScreen({ name: 'activity', assignment })}
      onTrophies={() => setScreen({ name: 'trophies' })}
      onFinish={() => void auth.childLogout().then(onLogout)}
    />
  );
}
