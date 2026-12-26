// Live demonstration of extensibility: adds one plug-in folder, then shows what changed.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = 'client-pwa/src/activity-plugins/weather-clothes';
const run = (command) => execSync(command, { cwd: root, stdio: 'inherit' });
const read = (command) => execSync(command, { cwd: root, encoding: 'utf8' }).trim();

if (process.argv.includes('--remove')) {
  rmSync(join(root, target), { recursive: true, force: true });
  run('npm run build');
  console.log('\nRemoved the extra activity.');
  process.exit();
}

if (existsSync(join(root, target))) {
  console.log('The extra activity is already there. Run "npm run demo:remove-plugin" first.');
  process.exit(1);
}
cpSync(join(root, 'scripts/extra-plugin/weather-clothes'), join(root, target), { recursive: true });

console.log(`\n1. One folder added: ${target}\n`);
if (existsSync(join(root, '.git'))) {
  console.log(read(`git status --short -- ${target}`));
  const changed = read('git diff --name-only -- client-pwa/src server-api/src shared-contracts');
  console.log(`\n2. Existing source files changed: ${changed === '' ? 0 : `\n${changed}`}\n`);
}
console.log('3. All existing tests, plus the new one:\n');
run('npx vitest run');
console.log('\n4. Building\n');
run('npm run build');
console.log('\nDone. Reload the administrator page: the new activity is waiting to be registered.');
