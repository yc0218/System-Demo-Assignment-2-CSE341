import { checkPlugin } from '@ppdk/shared-contracts/playThrough';
import { expect, it } from 'vitest';
import plugin from './index';

it('can be finished at every level with 40 different sets of questions', () => {
  expect(checkPlugin(plugin)).toEqual([]);
});

it('has one shape missing at the end of each pattern', () => {
  plugin.initializeModule({ level: 2, seed: 3 });
  const pictures = plugin.renderExercise().stage!.pictures!;
  expect(pictures.at(-1)).toBeNull();
  expect(pictures.filter((item) => item === null)).toHaveLength(1);
});
