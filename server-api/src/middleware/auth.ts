import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@ppdk/shared-contracts';
import type { AuthService, TokenClaims } from '../services/AuthService';
import { ServiceError } from '../services/errors';

declare module 'express-serve-static-core' {
  interface Request {
    user?: TokenClaims;
  }
}

/** Role-based access control. 401 means "who are you?", 403 means "not with this role". */
export function requireRole(auth: AuthService, ...roles: Role[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new ServiceError(401, 'Please log in');
    const user = await auth.verifyToken(token);
    if (!roles.includes(user.role)) throw new ServiceError(403, 'Your role cannot use this');
    req.user = user;
    next();
  };
}
