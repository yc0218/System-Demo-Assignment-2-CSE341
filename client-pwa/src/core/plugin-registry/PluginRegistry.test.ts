import { describe, expect, it } from 'vitest';
import { LEARNING_DOMAINS } from '@ppdk/shared-contracts';
import { discoverPlugins } from './discoverPlugins';
import { PluginRegistry } from './PluginRegistry';

describe('PluginRegistry', () => {
  it('finds the plug-in folders by itself, with at least one for each domain', () => {
    const registry = discoverPlugins();
    expect(registry.rejected).toEqual([]);
    expect(new Set(registry.list().map((manifest) => manifest.domain))).toEqual(new Set(LEARNING_DOMAINS));
  });

  it('refuses a plug-in that breaks the contract and keeps the good ones', () => {
    const registry = new PluginRegistry();
    const good = discoverPlugins().getPlugin('fruit-counting');
    expect(registry.register({ manifest: { id: 'Broken Id' } }, 'broken')).toBe(false);
    expect(registry.register(undefined, 'empty')).toBe(false);
    expect(registry.register(good, 'numeracy')).toBe(true);
    expect(registry.register(good, 'copy')).toBe(false);
    expect(registry.list()).toHaveLength(1);
    expect(registry.rejected.map((item) => item.source)).toEqual(['broken', 'empty', 'copy']);
    expect(registry.rejected[0]!.problems).toContain('is missing renderExercise()');
  });
});
