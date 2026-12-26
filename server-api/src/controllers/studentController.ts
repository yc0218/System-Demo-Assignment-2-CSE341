import type { Request, Response } from 'express';
import { SyncRequestSchema } from '@ppdk/shared-contracts';
import type { ProgressTrackerService } from '../services/ProgressTrackerService';
import type { TelemetrySyncService } from '../services/TelemetrySyncService';

export const studentController = (telemetry: TelemetrySyncService, progress: ProgressTrackerService) => ({
  async home(req: Request, res: Response) {
    res.json(await progress.getStudentHome(req.user!.sub));
  },
  async sync(req: Request, res: Response) {
    const { logs } = SyncRequestSchema.parse(req.body);
    res.json(await telemetry.upsertLogs(req.user!.sub, logs));
  },
});
