import type { Request, Response } from 'express';
import { z } from 'zod';
import { AssignmentsSchema, SensoryProfileSchema } from '@ppdk/shared-contracts';
import type { ProgressTrackerService } from '../services/ProgressTrackerService';

const studentId = (req: Request) => z.uuid().parse(req.params.studentId);

export const teacherController = (progress: ProgressTrackerService) => ({
  async students(req: Request, res: Response) {
    res.json(await progress.listStudents(req.user!));
  },
  async progress(req: Request, res: Response) {
    res.json(await progress.aggregateProgress(req.user!, studentId(req)));
  },
  async report(req: Request, res: Response) {
    res.json(await progress.getReportData(req.user!, studentId(req)));
  },
  async sensoryProfile(req: Request, res: Response) {
    res.json(await progress.getSensoryProfile(req.user!, studentId(req)));
  },
  async saveSensoryProfile(req: Request, res: Response) {
    await progress.saveSensoryProfile(req.user!, studentId(req), SensoryProfileSchema.parse(req.body));
    res.sendStatus(204);
  },
  async plugins(_req: Request, res: Response) {
    res.json(await progress.listAssignablePlugins());
  },
  async assignments(req: Request, res: Response) {
    res.json(await progress.getAssignments(req.user!, studentId(req)));
  },
  async saveAssignments(req: Request, res: Response) {
    await progress.saveAssignments(req.user!, studentId(req), AssignmentsSchema.parse(req.body).assignments);
    res.sendStatus(204);
  },
});
