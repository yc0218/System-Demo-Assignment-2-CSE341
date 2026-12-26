import { useEffect, useState, useSyncExternalStore } from 'react';
import { feedbackTimings, percentile } from '../core/engine/feedbackTimer';
import type { OfflineSyncManager } from '../modules/offline-sync/OfflineSyncManager';

/** Live measurements for the demonstration. Shift+E opens it, or add ?evidence to the address. */
export function EvidencePanel({ sync }: { sync: OfflineSyncManager }) {
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).has('evidence'));
  const [online, setOnline] = useState(navigator.onLine);
  const timings = useSyncExternalStore(feedbackTimings.subscribe, feedbackTimings.get);
  const status = useSyncExternalStore(sync.subscribe, sync.getStatus);

  useEffect(() => {
    const toggle = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement;
      if (event.shiftKey && event.key.toLowerCase() === 'e' && !typing) setOpen((value) => !value);
    };
    const network = () => setOnline(navigator.onLine);
    window.addEventListener('keydown', toggle);
    window.addEventListener('online', network);
    window.addEventListener('offline', network);
    return () => {
      window.removeEventListener('keydown', toggle);
      window.removeEventListener('online', network);
      window.removeEventListener('offline', network);
    };
  }, []);

  if (!open) return null;
  const visual = timings.map((timing) => timing.visualMs);
  const audio = timings.flatMap((timing) => (timing.audioMs === null ? [] : [timing.audioMs]));
  const ms = (value: number | undefined) => (value === undefined ? 'none yet' : `${value.toFixed(0)} ms`);
  return (
    <aside className="evidence" aria-label="Live measurements">
      <h2>Live measurements</h2>
      <dl>
        <dt>Last touch to picture</dt>
        <dd>{ms(visual.at(-1))}</dd>
        <dt>Last touch to sound</dt>
        <dd>{ms(audio.at(-1))}</dd>
        <dt>Slowest picture of {visual.length}</dt>
        <dd>{ms(visual.length ? Math.max(...visual) : undefined)}</dd>
        <dt>95th percentile</dt>
        <dd>{ms(visual.length ? percentile(visual, 0.95) : undefined)}</dd>
        <dt>Network</dt>
        <dd>{online ? (status.serverReachable ? 'online' : 'server not reachable') : 'offline'}</dd>
        <dt>Results waiting on device</dt>
        <dd data-testid="pending-count">{status.pending}</dd>
        <dt>Last sent</dt>
        <dd>{status.lastSyncedAt ? new Date(status.lastSyncedAt).toLocaleTimeString() : 'not yet'}</dd>
      </dl>
    </aside>
  );
}
