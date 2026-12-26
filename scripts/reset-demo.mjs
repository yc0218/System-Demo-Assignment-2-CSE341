// Deletes the laptop demo database. The next `npm run demo` creates a fresh one.
import { rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const folder = resolve(root, process.argv[2] ?? 'data');
if (folder !== join(root, 'data') && !folder.startsWith(join(root, 'data') + '/') && !folder.startsWith(join(root, 'data') + '\\')) {
  throw new Error('Only the data folder can be reset');
}
rmSync(folder, { recursive: true, force: true });
console.log('Demo data removed. Run "npm run demo" to start again.');
