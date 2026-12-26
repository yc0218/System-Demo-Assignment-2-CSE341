import { ActivityLogSchema, type ActivityLog, type SyncResponse } from '@ppdk/shared-contracts';
import type { DataRepository } from '../models/DataRepository';

export class TelemetrySyncService {
  constructor(private readonly repository: DataRepository) {}

  /**
   * Idempotent. A tablet that never saw our reply sends the batch again, and
   * the second copy changes nothing.
   */
  async upsertLogs(studentId: string, batch: unknown[]): Promise<SyncResponse> {
    const valid = new Map<string, ActivityLog>();
    const rejectedIds: string[] = [];
    for (const item of batch) {
      const parsed = ActivityLogSchema.safeParse(item);
      // A child's token can only store that child's own results.
      if (parsed.success && parsed.data.studentId === studentId) valid.set(parsed.data.logId, parsed.data);
      else rejectedIds.push(readLogId(item));
    }

    const ids = [...valid.keys()];
    const inserted = new Set(await this.repository.upsertLogs([...valid.values()]));
    const alreadyStored = await this.repository.findStoredLogIds(
      studentId,
      ids.filter((id) => !inserted.has(id)),
    );
    const syncedIds = [...inserted, ...alreadyStored];
    rejectedIds.push(...ids.filter((id) => !syncedIds.includes(id)));
    return { syncedIds, duplicateIds: alreadyStored, rejectedIds };
  }
}

function readLogId(item: unknown): string {
  const id = (item as { logId?: unknown } | null)?.logId;
  return typeof id === 'string' ? id.slice(0, 64) : 'unknown';
}
