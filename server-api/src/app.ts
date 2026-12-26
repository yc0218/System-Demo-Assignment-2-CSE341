import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { errorHandler } from './middleware/errors';
import { DataRepository } from './models/DataRepository';
import type { Database } from './models/database';
import { createRoutes } from './routes';
import { AuthService } from './services/AuthService';
import { ProgressTrackerService } from './services/ProgressTrackerService';
import { TelemetrySyncService } from './services/TelemetrySyncService';

export interface AppOptions {
  jwtSecret: string;
  bcryptRounds?: number;
  /** Serve the built client from here when there is no Nginx in front (laptop demo). */
  clientDir?: string;
}

export function createApp(db: Database, options: AppOptions): Express {
  const repository = new DataRepository(db);
  const services = {
    auth: new AuthService(repository, options.jwtSecret, options.bcryptRounds),
    telemetry: new TelemetrySyncService(repository),
    progress: new ProgressTrackerService(repository),
  };

  const app = express();
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'img-src': ["'self'", 'data:', 'blob:'],
          'font-src': ["'self'", 'data:'],
          'connect-src': ["'self'"],
          'upgrade-insecure-requests': null,
        },
      },
      strictTransportSecurity: false, // Nginx sets this where HTTPS is on.
    }),
  );
  app.use('/api', express.json({ limit: '200kb' }), (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api/v1', createRoutes(services));
  app.use('/api', (_req, res) => void res.status(404).json({ error: 'Not found' }));

  const { clientDir } = options;
  if (clientDir && existsSync(join(clientDir, 'index.html'))) {
    app.use(
      express.static(clientDir, {
        setHeaders: (res, path) => {
          // Built assets have a content hash in their name. Everything else must be checked each time.
          res.setHeader('Cache-Control', path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
        },
      }),
    );
  }
  app.use(errorHandler);
  return app;
}
