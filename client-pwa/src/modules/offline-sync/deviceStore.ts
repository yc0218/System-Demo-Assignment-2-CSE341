import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { ActivityLog, SessionUser, StudentHome } from '@ppdk/shared-contracts';

export type LogStatus = 'pending' | 'synced' | 'rejected';
export interface StoredLog extends ActivityLog {
  status: LogStatus;
}

interface DeviceSchema extends DBSchema {
  logs: { key: string; value: StoredLog; indexes: { status: LogStatus; studentId: string } };
  /** One token per child, kept after logout until that child's results are sent. */
  tokens: { key: string; value: { studentId: string; token: string } };
  homes: { key: string; value: { studentId: string; home: StudentHome } };
  settings: { key: string; value: unknown };
}

const KEEP_SYNCED_FOR_MS = 7 * 24 * 60 * 60 * 1000;

/** IndexedDB on the tablet. It survives a closed tab, a crash and a restart. */
export class DeviceStore {
  private constructor(private readonly db: IDBPDatabase<DeviceSchema>) {}

  static async open(name = 'ppdk-learning'): Promise<DeviceStore> {
    const db = await openDB<DeviceSchema>(name, 1, {
      upgrade(database) {
        const logs = database.createObjectStore('logs', { keyPath: 'logId' });
        logs.createIndex('status', 'status');
        logs.createIndex('studentId', 'studentId');
        database.createObjectStore('tokens', { keyPath: 'studentId' });
        database.createObjectStore('homes', { keyPath: 'studentId' });
        database.createObjectStore('settings');
      },
    });
    return new DeviceStore(db);
  }

  /* ---------- activity logs ---------- */

  async addPendingLog(log: ActivityLog): Promise<void> {
    await this.db.put('logs', { ...log, status: 'pending' });
  }

  pendingLogs(): Promise<StoredLog[]> {
    return this.db.getAllFromIndex('logs', 'status', 'pending');
  }

  countPending(): Promise<number> {
    return this.db.countFromIndex('logs', 'status', 'pending');
  }

  logsFor(studentId: string): Promise<StoredLog[]> {
    return this.db.getAllFromIndex('logs', 'studentId', studentId);
  }

  async markLogs(ids: string[], status: LogStatus): Promise<void> {
    const tx = this.db.transaction('logs', 'readwrite');
    for (const id of ids) {
      const log = await tx.store.get(id);
      if (log) await tx.store.put({ ...log, status });
    }
    await tx.done;
  }

  /** Only results the server has confirmed are ever deleted. */
  async deleteOldSyncedLogs(now = Date.now()): Promise<void> {
    const tx = this.db.transaction('logs', 'readwrite');
    for (const log of await tx.store.index('status').getAll('synced')) {
      if (now - Date.parse(log.completedAt) > KEEP_SYNCED_FOR_MS) await tx.store.delete(log.logId);
    }
    await tx.done;
  }

  /* ---------- tokens, cached home screen, settings ---------- */

  async getToken(studentId: string): Promise<string | undefined> {
    return (await this.db.get('tokens', studentId))?.token;
  }

  async saveToken(studentId: string, token: string): Promise<void> {
    await this.db.put('tokens', { studentId, token });
  }

  async deleteToken(studentId: string): Promise<void> {
    await this.db.delete('tokens', studentId);
  }

  async getHome(studentId: string): Promise<StudentHome | undefined> {
    return (await this.db.get('homes', studentId))?.home;
  }

  async saveHome(studentId: string, home: StudentHome): Promise<void> {
    await this.db.put('homes', { studentId, home });
  }

  async getCurrentChild(): Promise<SessionUser | undefined> {
    return (await this.db.get('settings', 'currentChild')) as SessionUser | undefined;
  }

  async setCurrentChild(user: SessionUser | null): Promise<void> {
    if (user) await this.db.put('settings', user, 'currentChild');
    else await this.db.delete('settings', 'currentChild');
  }

  /** A random name for this tablet. It says nothing about who uses it. */
  async getDeviceId(): Promise<string> {
    const existing = (await this.db.get('settings', 'deviceId')) as string | undefined;
    if (existing) return existing;
    const created = crypto.randomUUID();
    await this.db.put('settings', created, 'deviceId');
    return created;
  }
}
