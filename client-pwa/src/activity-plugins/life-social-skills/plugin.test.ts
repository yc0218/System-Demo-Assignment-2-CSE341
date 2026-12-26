import { checkPlugin } from '@ppdk/shared-contracts/playThrough';
import { expect, it } from 'vitest';
import plugin from './index';

it('can be finished at every level with 40 different sets of questions', () => {
  expect(checkPlugin(plugin)).toEqual([]);
});

it('accepts the steps only in order', () => {
  plugin.initializeModule({ level: 1, seed: 5 });
  const view = plugin.renderExercise();
  const notFirst = view.tiles.find((tile) => tile.id !== view.hintTileIds[0])!;
  expect(plugin.evaluateResponse({ tileId: notFirst.id }).correct).toBe(false);
  expect(plugin.evaluateResponse({ tileId: view.hintTileIds[0]! }).correct).toBe(true);
});
