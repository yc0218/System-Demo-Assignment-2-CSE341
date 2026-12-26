import { checkPlugin } from '@ppdk/shared-contracts/playThrough';
import { expect, it } from 'vitest';
import plugin from './index';

it('can be finished at every level with 40 different sets of questions', () => {
  expect(checkPlugin(plugin)).toEqual([]);
});

it('offers only one picture that starts with the letter', () => {
  for (let seed = 1; seed <= 60; seed++) {
    plugin.initializeModule({ level: 3, seed });
    const view = plugin.renderExercise();
    const letter = view.prompt.at(-2)!.toLowerCase();
    expect(view.tiles.filter((tile) => tile.label.startsWith(letter))).toHaveLength(1);
  }
});
