import type { Request, Response } from 'express';
import { PictureLoginSchema, StaffLoginSchema } from '@ppdk/shared-contracts';
import type { AuthService } from '../services/AuthService';

export const authController = (auth: AuthService) => ({
  async children(_req: Request, res: Response) {
    res.json(await auth.listChildren());
  },
  async pictureLogin(req: Request, res: Response) {
    const { studentId, icons } = PictureLoginSchema.parse(req.body);
    res.json(await auth.pictureLogin(studentId, icons));
  },
  async staffLogin(req: Request, res: Response) {
    const { email, password } = StaffLoginSchema.parse(req.body);
    res.json(await auth.staffLogin(email, password));
  },
});
