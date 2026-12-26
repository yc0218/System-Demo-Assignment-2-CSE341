import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ServiceError } from '../services/errors';

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ServiceError) return void res.status(error.status).json({ error: error.message });
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    return void res.status(400).json({ error: `${issue?.path.join('.') || 'request'}: ${issue?.message ?? 'invalid'}` });
  }
  const status = (error as { status?: number }).status;
  if (status && status >= 400 && status < 500) return void res.status(status).json({ error: 'The request could not be read' });
  console.error(error);
  res.status(500).json({ error: 'Something went wrong on the server' });
}
