import { rateLimit } from 'express-rate-limit';

/**
 * Three pictures out of nine is easy for a child and only 729 combinations, so
 * guessing has to be slow. Five wrong tries lock that one account for a minute.
 * Keyed on the account, so one child's mistakes never lock out a classmate.
 */
export const loginLimiter = (accountField: 'studentId' | 'email') =>
  rateLimit({
    windowMs: 60_000,
    limit: 5,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `${accountField}:${String(req.body?.[accountField]).trim().toLowerCase().slice(0, 200)}`,
    message: { error: 'Too many tries. Wait one minute, then try again.' },
  });
