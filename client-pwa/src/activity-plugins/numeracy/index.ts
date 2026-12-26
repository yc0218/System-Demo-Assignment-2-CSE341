import { pictureLookup, RoundBasedPlugin, shuffle } from '@ppdk/shared-contracts';
import type { ActivityConfig, ActivityInput, PluginManifest, Random, RoundView, Verdict } from '@ppdk/shared-contracts';

const picture = pictureLookup(import.meta.glob<string>('./assets/*.svg', { eager: true, import: 'default' }));

const FRUIT = {
  apple: 'apples',
  banana: 'bananas',
  orange: 'oranges',
  strawberry: 'strawberries',
  pear: 'pears',
};
type Fruit = keyof typeof FRUIT;
const NUMBER_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
/** Level 1 has one kind of fruit, so a child cannot pick wrongly. Levels 2 and 3 mix in another kind. */
const LEVELS = {
  1: { needed: [1, 2, 3, 2, 3], spare: 1, distractors: 0 },
  2: { needed: [2, 3, 4, 3, 5], spare: 0, distractors: 2 },
  3: { needed: [4, 5, 6, 5, 6], spare: 0, distractors: 3 },
};

interface Round {
  fruit: Fruit;
  needed: number;
  tiles: { id: string; fruit: Fruit }[];
  collected: string[];
}

export class NumeracyPlugin extends RoundBasedPlugin<Round> {
  readonly manifest: PluginManifest = {
    id: 'fruit-counting',
    title: 'Fruit basket',
    description: 'Count fruit into a basket.',
    domain: 'numeracy',
    version: '1.0.0',
    icon: picture('icon'),
  };

  protected createRounds({ level }: ActivityConfig, random: Random): Round[] {
    const { needed, spare, distractors } = LEVELS[level];
    const order = shuffle(Object.keys(FRUIT) as Fruit[], random);
    return needed.map((count, index) => {
      const fruit = order[index % order.length]!;
      const other = order[(index + 1) % order.length]!;
      const tiles = [
        ...Array.from({ length: count + spare }, (_, i) => ({ id: `${fruit}-${i + 1}`, fruit })),
        ...Array.from({ length: distractors }, (_, i) => ({ id: `${other}-${i + 1}`, fruit: other })),
      ];
      return { fruit, needed: count, tiles: shuffle(tiles, random), collected: [] };
    });
  }

  protected viewRound({ fruit, needed, tiles, collected }: Round): RoundView {
    const next = tiles.find((tile) => tile.fruit === fruit && !collected.includes(tile.id));
    return {
      kind: 'collect',
      prompt: `Put ${needed} ${needed === 1 ? fruit : FRUIT[fruit]} in the basket.`,
      tiles: tiles.map((tile) => ({ id: tile.id, label: tile.fruit, picture: picture(tile.fruit), hideLabel: true })),
      container: { label: 'Basket', picture: picture('basket') },
      needed,
      collectedTileIds: [...collected],
      hintTileIds: next ? [next.id] : [],
    };
  }

  protected markAnswer(round: Round, { tileId }: ActivityInput): Verdict {
    const tile = round.tiles.find((item) => item.id === tileId);
    if (!tile || tile.fruit !== round.fruit || round.collected.includes(tileId)) {
      return { correct: false, message: `We need ${FRUIT[round.fruit]}. Try again.`, roundComplete: false };
    }
    round.collected.push(tileId);
    const count = round.collected.length;
    const roundComplete = count === round.needed;
    return { correct: true, message: `${NUMBER_WORDS[count]}${roundComplete ? '! Well done.' : '.'}`, roundComplete };
  }
}

export default new NumeracyPlugin();
