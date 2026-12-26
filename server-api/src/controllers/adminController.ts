import type { Request, Response } from 'express';
import { z } from 'zod';
import { CreateUserSchema, EnablePluginSchema, PluginIdSchema, RegisterPluginSchema, UpdateUserSchema } from '@ppdk/shared-contracts';
import type { AuthService } from '../services/AuthService';

export const adminController = (auth: AuthService) => ({
  async users(_req: Request, res: Response) {
    res.json(await auth.listUsers());
  },
  async createUser(req: Request, res: Response) {
    res.status(201).json(await auth.createUser(CreateUserSchema.parse(req.body)));
  },
  async updateUser(req: Request, res: Response) {
    res.json(await auth.updateUser(z.uuid().parse(req.params.id), UpdateUserSchema.parse(req.body), req.user!.sub));
  },
  async plugins(_req: Request, res: Response) {
    res.json(await auth.listPlugins());
  },
  async registerPlugin(req: Request, res: Response) {
    await auth.registerPlugin(RegisterPluginSchema.parse(req.body));
    res.sendStatus(204);
  },
  async enablePlugin(req: Request, res: Response) {
    await auth.enablePlugin(PluginIdSchema.parse(req.params.id), EnablePluginSchema.parse(req.body).enabled);
    res.sendStatus(204);
  },
});
