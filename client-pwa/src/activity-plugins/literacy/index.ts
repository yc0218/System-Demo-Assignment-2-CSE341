import { pictureLookup, RoundBasedPlugin, shuffle } from '@ppdk/shared-contracts';
import type { ActivityConfig, ActivityInput, PluginManifest, Random, RoundView, Verdict } from '@ppdk/shared-contracts';

const picture = pictureLookup(import.meta.glob<string>('./assets/*.svg', { eager: true, import: 'default' }));

const WORDS: Record<string, string[]> = {
  A: ['apple', 'ant'],
  B: ['ball', 'banana', 'bus'],
  C: ['cat', 'car', 'cake'],
  D: ['dog', 'duck'],
  F: ['fish', 'frog'],
  H: ['house', 'horse'],
  M: ['moon', 'monkey'],
  P: ['penguin', 'pizza'],
  S: ['sun', 'star', 'snake'],
  T: ['tree', 'turtle', 'train'],
};
const ROUNDS = 5;
const OPTIONS_BY_LEVEL = { 1: 2, 2: 3, 3: 4 };

interface Round {
  letter: string;
  answer: string;
  options: string[];
}

export class LiteracyPlugin extends RoundBasedPlugin<Round> {
  readonly manifest: PluginManifest = {
    id: 'letter-sounds',
    title: 'First letters',
    description: 'Find the picture that starts with a letter.',
    domain: 'literacy',
    version: '1.0.0',
    icon: picture('icon'),
  };

  protected createRounds({ level }: ActivityConfig, random: Random): Round[] {
    const letters = shuffle(Object.keys(WORDS), random);
    return letters.slice(0, ROUNDS).map((letter) => {
      const answer = shuffle(WORDS[letter]!, random)[0]!;
      const others = shuffle(letters.filter((other) => other !== letter), random)
        .slice(0, OPTIONS_BY_LEVEL[level] - 1)
        .map((other) => shuffle(WORDS[other]!, random)[0]!);
      return { letter, answer, options: shuffle([answer, ...others], random) };
    });
  }

  protected viewRound({ letter, answer, options }: Round): RoundView {
    return {
      kind: 'choose',
      prompt: `Which one starts with ${letter}?`,
      stage: { pictures: [{ label: `The letter ${letter}`, text: `${letter} ${letter.toLowerCase()}` }] },
      tiles: options.map((word) => ({ id: word, label: word, picture: picture(word) })),
      hintTileIds: [answer],
    };
  }

  protected markAnswer({ letter, answer }: Round, { tileId }: ActivityInput): Verdict {
    const correct = tileId === answer;
    return {
      correct,
      message: correct ? `Yes! ${letter} is for ${answer}.` : `That is ${tileId}. Try again.`,
      roundComplete: correct,
    };
  }
}

export default new LiteracyPlugin();
