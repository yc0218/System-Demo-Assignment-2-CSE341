import { pictureLookup, RoundBasedPlugin, shuffle } from '@ppdk/shared-contracts';
import type { ActivityConfig, ActivityInput, PluginManifest, Random, RoundView, Verdict } from '@ppdk/shared-contracts';

const picture = pictureLookup(import.meta.glob<string>('./assets/*.svg', { eager: true, import: 'default' }));

/** Every shape has its own colour and outline, so colour is never the only clue. */
const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'heart'];
/** Each letter stands for a shape. The last letter is the answer. */
const PATTERNS = {
  1: ['ABAB', 'ABAB', 'AAAA', 'ABAB', 'ABAB'],
  2: ['ABABA', 'AABBAA', 'ABCABC', 'ABABAB', 'AABAAB'],
  3: ['ABCABC', 'AABBAAB', 'ABBABB', 'ABCABCA', 'ABACABAC'],
};
const OPTIONS_BY_LEVEL = { 1: 2, 2: 3, 3: 4 };

interface Round {
  sequence: string[];
  answer: string;
  options: string[];
}

export class CognitivePlugin extends RoundBasedPlugin<Round> {
  readonly manifest: PluginManifest = {
    id: 'what-comes-next',
    title: 'What comes next?',
    description: 'Finish a picture pattern.',
    domain: 'cognitive',
    version: '1.0.0',
    icon: picture('icon'),
  };

  protected createRounds({ level }: ActivityConfig, random: Random): Round[] {
    return PATTERNS[level].map((pattern) => {
      const shapes = shuffle(SHAPES, random);
      const full = [...pattern].map((letter) => shapes['ABC'.indexOf(letter)]!);
      const answer = full.pop()!;
      const used = [...new Set(full)].filter((shape) => shape !== answer);
      const unused = SHAPES.filter((shape) => shape !== answer && !used.includes(shape));
      const others = [...used, ...shuffle(unused, random)].slice(0, OPTIONS_BY_LEVEL[level] - 1);
      return { sequence: full, answer, options: shuffle([answer, ...others], random) };
    });
  }

  protected viewRound({ sequence, answer, options }: Round): RoundView {
    return {
      kind: 'choose',
      prompt: 'What comes next?',
      stage: { pictures: [...sequence.map((shape) => ({ label: shape, picture: picture(shape) })), null] },
      tiles: options.map((shape) => ({ id: shape, label: shape, picture: picture(shape) })),
      hintTileIds: [answer],
    };
  }

  protected markAnswer({ answer }: Round, { tileId }: ActivityInput): Verdict {
    const correct = tileId === answer;
    return {
      correct,
      message: correct ? `Yes! The ${answer} comes next.` : 'Look at the pattern. Try again.',
      roundComplete: correct,
    };
  }
}

export default new CognitivePlugin();
