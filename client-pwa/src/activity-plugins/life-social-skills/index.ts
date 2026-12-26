import { pictureLookup, RoundBasedPlugin, shuffle } from '@ppdk/shared-contracts';
import type { ActivityConfig, ActivityInput, PluginManifest, Random, RoundView, Verdict } from '@ppdk/shared-contracts';

const picture = pictureLookup(import.meta.glob<string>('./assets/*.svg', { eager: true, import: 'default' }));

/** Three steps come first in each list. Higher levels use more of the list. */
const ROUTINES = [
  {
    prompt: 'How do we wash our hands?',
    steps: { tap: 'Turn on the tap', soap: 'Use soap', rub: 'Rub hands', rinse: 'Rinse', dry: 'Dry hands' },
  },
  {
    prompt: 'How do we get ready for school?',
    steps: { bed: 'Wake up', toothbrush: 'Brush teeth', breakfast: 'Eat breakfast', backpack: 'Take bag', bus: 'Ride the bus' },
  },
  {
    prompt: 'How do we get dressed?',
    steps: { shirt: 'Put on shirt', trousers: 'Put on trousers', socks: 'Put on socks', shoes: 'Put on shoes', backpack: 'Take bag' },
  },
];
const STEPS_BY_LEVEL = { 1: 3, 2: 4, 3: 5 };

interface Round {
  prompt: string;
  steps: { id: string; label: string }[];
  shuffled: string[];
  placed: string[];
}

export class LifeSocialSkillsPlugin extends RoundBasedPlugin<Round> {
  readonly manifest: PluginManifest = {
    id: 'daily-steps',
    title: 'Step by step',
    description: 'Put a daily routine in order.',
    domain: 'life-social-skills',
    version: '1.0.0',
    icon: picture('icon'),
  };

  protected createRounds({ level }: ActivityConfig, random: Random): Round[] {
    return shuffle(ROUTINES, random).map(({ prompt, steps }) => {
      const list = Object.entries(steps)
        .slice(0, STEPS_BY_LEVEL[level])
        .map(([id, label]) => ({ id, label }));
      return { prompt, steps: list, shuffled: shuffle(list.map((step) => step.id), random), placed: [] };
    });
  }

  protected viewRound({ prompt, steps, shuffled, placed }: Round): RoundView {
    const next = steps[placed.length];
    return {
      kind: 'order',
      prompt,
      tiles: shuffled.map((id) => ({ id, label: steps.find((step) => step.id === id)!.label, picture: picture(id) })),
      placedTileIds: [...placed],
      hintTileIds: next ? [next.id] : [],
    };
  }

  protected markAnswer(round: Round, { tileId }: ActivityInput): Verdict {
    const next = round.steps[round.placed.length]!;
    if (tileId !== next.id) {
      const question = round.placed.length === 0 ? 'What is first?' : 'What is next?';
      return { correct: false, message: `Not yet. ${question}`, roundComplete: false };
    }
    round.placed.push(tileId);
    const roundComplete = round.placed.length === round.steps.length;
    return { correct: true, message: roundComplete ? `${next.label}. All done!` : `${next.label}.`, roundComplete };
  }
}

export default new LifeSocialSkillsPlugin();
