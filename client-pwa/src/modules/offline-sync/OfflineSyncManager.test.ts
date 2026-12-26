import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActivityLog, SyncResponse } from '@ppdk/shared-contracts';
import { DeviceStore } from './deviceStore';
import { LoginExpiredError, OfflineSyncManager } from './OfflineSyncManager';

const AINA = '20000000-0000-4000-8000-000000000001';
const DANISH = '20000000-0000-4000-8000-000000000002';

const makeLog = (studentId = AINA): ActivityLog => ({
  logId: crypto.randomUUID(), studentId, deviceId: crypto.randomUUID(), pluginId: 'letter-sounds', pluginVersion: '1.0.0',
  domain: 'literacy', level: 1, roundsTotal: 5, correctFirstTry: 4, attempts: 6, hintsUsed: 0, durationMs: 60_000,
  stars: 3, badges: [], completedAt: new Date().toISOString(),
});

/** Stands in for the server: keeps rows by id, as the real upsert does. */
class FakeServer {
  online = true;
  loseReply = false;
  readonly rows = new Map<string, string>();
  readonly calls: { token: string; count: number }[] = [];
  send = async (token: string, logs: ActivityLog[]): Promise<SyncResponse> => {
    if (!this.online) throw new Error('no network');
    this.calls.push({ token, count: logs.length });
    const duplicateIds = logs.filter((log) => this.rows.has(log.logId)).map((log) => log.logId);
    logs.forEach((log) => this.rows.set(log.logId, token));
    if (this.loseReply) throw new Error('reply lost');
    return { syncedIds: logs.map((log) => log.logId), duplicateIds, rejectedIds: [] };
  };
}

let server: FakeServer;
let store: DeviceStore;
let manager: OfflineSyncManager;
let delays: number[];
let dbName: string;

beforeEach(async () => {
  dbName = crypto.randomUUID();
  server = new FakeServer();
  store = await DeviceStore.open(dbName);
  await store.saveToken(AINA, 'token-aina');
  await store.saveToken(DANISH, 'token-danish');
  delays = [];
  manager = new OfflineSyncManager(store, server.send, { set: (_, ms) => delays.push(ms), clear: () => undefined });
});

const settled = () => vi.waitFor(async () => expect(manager.getStatus().pending).toBe(await store.countPending()));

describe('OfflineSyncManager', () => {
  it('keeps every result while offline and sends them all after reconnecting', async () => {
    server.online = false;
    for (let i = 0; i < 7; i++) await manager.enqueue(makeLog());
    await manager.flushQueue();
    expect(manager.getStatus()).toMatchObject({ pending: 7, serverReachable: false });

    server.online = true;
    manager.onReconnect();
    await vi.waitFor(() => expect(manager.getStatus().pending).toBe(0));
    expect(server.rows.size).toBe(7);
  });

  it('survives a restart of the tablet', async () => {
    server.online = false;
    await manager.enqueue(makeLog());
    await manager.flushQueue();

    server.online = true;
    const afterRestart = new OfflineSyncManager(await DeviceStore.open(dbName), server.send);
    await afterRestart.start(new EventTarget());
    await vi.waitFor(() => expect(server.rows.size).toBe(1));
  });

  it('sends again after a lost reply without making a second copy', async () => {
    server.loseReply = true;
    await manager.enqueue(makeLog());
    await manager.flushQueue();
    expect(manager.getStatus().pending).toBe(1);

    server.loseReply = false;
    await manager.flushQueue();
    await settled();
    expect(manager.getStatus().pending).toBe(0);
    expect(server.rows.size).toBe(1);
  });

  it('waits longer after each failure, up to one minute', async () => {
    server.online = false;
    await store.addPendingLog(makeLog());
    for (let i = 0; i < 7; i++) await manager.flushQueue();
    expect(delays).toEqual([2000, 4000, 8000, 16000, 32000, 60000, 60000]);
  });

  it('sends each child’s results with that child’s own token', async () => {
    await store.addPendingLog(makeLog(AINA));
    await store.addPendingLog(makeLog(DANISH));
    await manager.flushQueue();
    expect(new Set(server.rows.values())).toEqual(new Set(['token-aina', 'token-danish']));
  });

  it('sends a long queue in batches of 50', async () => {
    for (let i = 0; i < 120; i++) await store.addPendingLog(makeLog());
    await manager.flushQueue();
    expect(server.calls.map((call) => call.count)).toEqual([50, 50, 20]);
  });

  it('keeps results when the login has expired, and does not block other children', async () => {
    manager = new OfflineSyncManager(store, async (token, logs) => {
      if (token === 'token-aina') throw new LoginExpiredError();
      return server.send(token, logs);
    });
    await store.addPendingLog(makeLog(AINA));
    await store.addPendingLog(makeLog(DANISH));
    await manager.flushQueue();
    expect(server.rows.size).toBe(1);
    expect(manager.getStatus().pending).toBe(1);
    expect(await store.getToken(AINA)).toBeUndefined();
  });

  it('never deletes a result the server has not confirmed', async () => {
    const old = { ...makeLog(), completedAt: '2020-01-01T00:00:00.000Z' };
    const oldSynced = { ...makeLog(), completedAt: '2020-01-01T00:00:00.000Z' };
    await store.addPendingLog(old);
    await store.addPendingLog(oldSynced);
    await store.markLogs([oldSynced.logId], 'synced');
    await store.deleteOldSyncedLogs();
    expect((await store.logsFor(AINA)).map((log) => log.logId)).toEqual([old.logId]);
  });
});
