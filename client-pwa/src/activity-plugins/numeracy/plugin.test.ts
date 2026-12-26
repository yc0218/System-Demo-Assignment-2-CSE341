import { checkPlugin } from '@ppdk/shared-contracts/playThrough';
import { expect, it } from 'vitest';
import plugin from './index';

it('can be finished at every level with 40 different sets of questions', () => {
  expect(checkPlugin(plugin)).toEqual([]);
});

it('needs the exact number of the right fruit', () => {
  plugin.initializeModule({ level: 2, seed: 7 });
  const view = plugin.renderExercise();
  if (view.kind !== 'collect') throw new Error('expected a counting exercise');
  const right = view.tiles.filter((tile) => tile.label === view.tiles.find((item) => item.id === view.hintTileIds[0])!.label);
  const wrong = view.tiles.find((tile) => !right.includes(tile))!;

  expect(plugin.evaluateResponse({ tileId: wrong.id })).toMatchObject({ correct: false, roundComplete: false });
  const results = right.map((tile) => plugin.evaluateResponse({ tileId: tile.id }).roundComplete);
  expect(results).toEqual([...Array(view.needed - 1).fill(false), true]);
});
