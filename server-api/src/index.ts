import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';
import { connectDatabase, migrate } from './models/database';
import { DataRepository } from './models/DataRepository';
import { seedDemoData } from './seed';
import { AuthService } from './services/AuthService';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dataDir = resolve(root, process.env.DATA_DIR ?? 'data');
const port = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

/** Production must be given a secret. A laptop demo makes one and keeps it, so restarts do not log anyone out. */
function readJwtSecret(): string {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (isProduction) throw new Error('Set JWT_SECRET (see .env.example)');
  const file = join(dataDir, 'jwt-secret');
  if (!existsSync(file)) {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(file, randomBytes(48).toString('hex'), { mode: 0o600 });
  }
  return readFileSync(file, 'utf8');
}

const connection = await connectDatabase({ url: process.env.DATABASE_URL, dataDir: join(dataDir, 'postgres') });
await migrate(connection);
const repository = new DataRepository(connection.db);
if (process.env.SEED_DEMO !== 'false') await seedDemoData(repository);
else await createFirstAdmin();

/** A real centre starts empty, so the first administrator comes from .env. */
async function createFirstAdmin() {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  if (!email || !password || (await repository.listUsers({ role: 'admin' })).length > 0) return;
  await new AuthService(repository, readJwtSecret()).createUser({ role: 'admin', displayName: 'Administrator', email, password });
}

const app = createApp(connection.db, { jwtSecret: readJwtSecret(), clientDir: join(root, 'client-pwa/dist') });
const server = app.listen(port, () => {
  console.log(`PPDK server ready on http://localhost:${port} (${connection.kind} PostgreSQL)`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close(async () => {
      await connection.close();
      process.exit(0);
    });
    server.closeAllConnections();
  });
}
