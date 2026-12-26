import { checkPlugin } from '@ppdk/shared-contracts/playThrough';
import { expect, it } from 'vitest';
import plugin from './index';

it('can be finished at every level with 40 different sets of questions', () => {
  expect(checkPlugin(plugin)).toEqual([]);
});

it('never offers two feelings that would both be fair', () => {
  for (let seed = 1; seed <= 60; seed++) {
    plugin.initializeModule({ level: 3, seed });
    const view = plugin.renderExercise();
    if (view.prompt.includes('teddy')) expect(view.tiles.map((tile) => tile.id)).not.toContain('sad');
  }
});
