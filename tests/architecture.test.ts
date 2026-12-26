import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/* Checks the dependency rules of Figure 4.1 on every run, so the code cannot drift from the design. */

const root = resolve(import.meta.dirname, '..');

function sourceFiles(folder: string): string[] {
  return readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !file.endsWith('.test.ts'))
    .map((file) => join(folder, file).split(sep).join('/'));
}

/** What a file imports: a path from the repository root, or a package name. */
function importsOf(file: string): string[] {
  const source = readFileSync(join(root, file), 'utf8');
  const targets = [...source.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map((match) => match[1]!);
  return targets.map((target) => (target.startsWith('.') ? relative(root, resolve(root, dirname(file), target)).split(sep).join('/') : target));
}

const violations = (folder: string, isAllowed: (target: string, file: string) => boolean) =>
  sourceFiles(folder).flatMap((file) => importsOf(file).filter((target) => !isAllowed(target, file)).map((target) => `${file} imports ${target}`));

describe('Figure 4.1 dependency rules', () => {
  it('rule 1: plug-ins depend only on the shared contracts', () => {
    expect(violations('client-pwa/src/activity-plugins', (target) => target === '@ppdk/shared-contracts')).toEqual([]);
  });

  it('rule 2: nothing outside a plug-in folder names a plug-in', () => {
    const plugins = readdirSync(join(root, 'client-pwa/src/activity-plugins'));
    const ids = plugins.map((name) => /id: '([^']+)'/.exec(readFileSync(join(root, 'client-pwa/src/activity-plugins', name, 'index.ts'), 'utf8'))![1]!);
    expect(ids.length).toBeGreaterThanOrEqual(5);
    const rest = sourceFiles('client-pwa/src').filter((file) => !file.includes('/activity-plugins/'));
    const named = rest.filter((file) => ids.some((id) => readFileSync(join(root, file), 'utf8').includes(id)));
    expect(named).toEqual([]);
    expect(violations('client-pwa/src/core', (target) => !target.includes('activity-plugins'))).toEqual([]);
  });

  it('rule 3: server layers call downwards only', () => {
    const src = 'server-api/src/';
    const allowed: Record<string, string[]> = {
      routes: ['controllers', 'middleware', 'services', 'routes'],
      controllers: ['services'],
      services: ['models', 'services'],
      models: ['models'],
    };
    for (const [layer, targets] of Object.entries(allowed)) {
      expect(violations(src + layer, (target) => !target.startsWith(src) || targets.some((name) => target.startsWith(src + name)))).toEqual([]);
    }
  });

  it('rule 3: services know nothing about HTTP, and only models know the database', () => {
    expect(violations('server-api/src/services', (target) => !['express', 'drizzle-orm', 'pg'].some((name) => target.startsWith(name)))).toEqual([]);
    expect(violations('server-api/src/controllers', (target) => !target.startsWith('drizzle-orm'))).toEqual([]);
  });

  it('rule 4: client and server share one telemetry contract', () => {
    const definitions = [...sourceFiles('client-pwa/src'), ...sourceFiles('server-api/src'), ...sourceFiles('shared-contracts')].filter((file) =>
      readFileSync(join(root, file), 'utf8').includes('ActivityLogSchema ='),
    );
    expect(definitions).toEqual(['shared-contracts/TelemetrySchema.ts']);
  });
});
