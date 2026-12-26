import { MAX_BATCH_SIZE, type ActivityLog, type SyncResponse } from '@ppdk/shared-contracts';
import type { DeviceStore, StoredLog } from './deviceStore';

export type SendBatch = (token: string, logs: ActivityLog[]) => Promise<SyncResponse>;

export interface SyncStatus {
  pending: number;
  /** false after a send fails, true after one works. */
  serverReachable: boolean;
  lastSyncedAt: number | null;
}

interface Timer {
  set(callback: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}
const browserTimer: Timer = {
  set: (callback, ms) => setTimeout(callback, ms),
  clear: (handle) => clearTimeout(handle as number),
};

const FIRST_RETRY_MS = 2_000;
const LONGEST_RETRY_MS = 60_000;

/** The persistence path (Figure 3.1, steps 7 to 17): save here first, send when possible. */
export class OfflineSyncManager {
  private status: SyncStatus = { pending: 0, serverReachable: true, lastSyncedAt: null };
  private readonly listeners = new Set<() => void>();
  private flushing?: Promise<void>;
  private flushAgain = false;
  private failures = 0;
  private retryHandle: unknown;

  constructor(
    private readonly store: DeviceStore,
    private readonly send: SendBatch,
    private readonly timer: Timer = browserTimer,
  ) {}

  /** Starts listening for Wi-Fi and sends anything left from last time. */
  async start(target: Pick<EventTarget, 'addEventListener'> = window): Promise<void> {
    target.addEventListener('online', () => this.onReconnect());
    await this.store.deleteOldSyncedLogs();
    await this.refreshPending();
    void this.flushQueue();
  }

  /** Resolves when the log is on disk. Sending happens afterwards, in the background. */
  async enqueue(log: ActivityLog): Promise<void> {
    await this.store.addPendingLog(log);
    await this.refreshPending();
    void this.flushQueue();
  }

  onReconnect(): void {
    this.failures = 0;
    void this.flushQueue();
  }

  /** Only one flush runs at a time. A call during a flush makes it go round once more. */
  flushQueue(): Promise<void> {
    if (this.flushing) {
      this.flushAgain = true;
      return this.flushing;
    }
    this.flushing = this.flushUntilDone().finally(() => {
      this.flushing = undefined;
    });
    return this.flushing;
  }

  private async flushUntilDone(): Promise<void> {
    this.timer.clear(this.retryHandle);
    try {
      do {
        this.flushAgain = false;
        await this.sendPending();
      } while (this.flushAgain);
      this.failures = 0;
    } catch {
      // The logs are still pending, so nothing is lost. Wait longer after each failure.
      const delay = Math.min(FIRST_RETRY_MS * 2 ** this.failures++, LONGEST_RETRY_MS);
      this.retryHandle = this.timer.set(() => void this.flushQueue(), delay);
      this.update({ serverReachable: false });
    }
    await this.refreshPending();
  }

  /** Each child's results go with that child's own token, even after someone else logs in. */
  private async sendPending(): Promise<void> {
    for (const [studentId, logs] of groupByStudent(await this.store.pendingLogs())) {
      const token = await this.store.getToken(studentId);
      if (!token) continue; // Sent the next time this child logs in.
      for (let i = 0; i < logs.length; i += MAX_BATCH_SIZE) {
        const batch = logs.slice(i, i + MAX_BATCH_SIZE).map(({ status: _status, ...log }) => log);
        let reply: SyncResponse;
        try {
          reply = await this.send(token, batch);
        } catch (error) {
          if (!(error instanceof LoginExpiredError)) throw error;
          await this.store.deleteToken(studentId);
          break;
        }
        await this.store.markLogs(reply.syncedIds, 'synced');
        await this.store.markLogs(reply.rejectedIds, 'rejected');
        this.update({ serverReachable: true, lastSyncedAt: Date.now() });
      }
    }
  }

  /* ---------- status for the screen ---------- */

  getStatus = (): SyncStatus => this.status;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  private async refreshPending(): Promise<void> {
    this.update({ pending: await this.store.countPending() });
  }

  private update(changes: Partial<SyncStatus>): void {
    this.status = { ...this.status, ...changes };
    this.listeners.forEach((listener) => listener());
  }
}

/** The server no longer accepts this child's token. The logs wait for the next login. */
export class LoginExpiredError extends Error {}

function groupByStudent(logs: StoredLog[]): Map<string, StoredLog[]> {
  const groups = new Map<string, StoredLog[]>();
  for (const log of logs) groups.set(log.studentId, [...(groups.get(log.studentId) ?? []), log]);
  return groups;
}
