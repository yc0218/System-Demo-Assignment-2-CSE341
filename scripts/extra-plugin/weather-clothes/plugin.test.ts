import { checkPlugin } from '@ppdk/shared-contracts/playThrough';
import { expect, it } from 'vitest';
import plugin from './index';

it('can be finished at every level with 40 different sets of questions', () => {
  expect(checkPlugin(plugin)).toEqual([]);
});

it('meets the plug-in contract', () => {
  expect(plugin.manifest.id).toBe('weather-clothes');
});
