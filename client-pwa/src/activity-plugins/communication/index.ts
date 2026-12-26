import { pictureLookup, RoundBasedPlugin, shuffle } from '@ppdk/shared-contracts';
import type { ActivityConfig, ActivityInput, PluginManifest, Random, RoundView, Verdict } from '@ppdk/shared-contracts';

const picture = pictureLookup(import.meta.glob<string>('./assets/*.svg', { eager: true, import: 'default' }));

const FEELINGS = ['happy', 'sad', 'angry', 'scared', 'tired'];
const STORIES = [
  { story: 'Sara got a present.', art: 'gift', feeling: 'happy' },
  { story: 'It is Adam’s birthday.', art: 'cake', feeling: 'happy' },
  { story: 'The balloon flew away.', art: 'balloon', feeling: 'sad' },
  { story: 'Ravi lost his ball.', art: 'ball', feeling: 'sad' },
  { story: 'The thunder is very loud.', art: 'thunder', feeling: 'scared' },
  { story: 'Mei sees a big spider.', art: 'spider', feeling: 'scared' },
  { story: 'Someone broke Nur’s teddy.', art: 'teddy', feeling: 'angry' },
  { story: 'It is late at night.', art: 'night', feeling: 'tired' },
  { story: 'Ali ran a long way.', art: 'running', feeling: 'tired' },
];
/** Sad and angry are both fair answers to a broken teddy, so they never appear together there. */
const ALSO_FAIR: Record<string, string[]> = { teddy: ['sad'], ball: ['angry'], balloon: ['angry'], night: ['scared'], running: ['happy'] };
const ROUNDS = 5;
const OPTIONS_BY_LEVEL = { 1: 2, 2: 3, 3: 4 };

interface Round {
  story: string;
  art: string;
  feeling: string;
  options: string[];
}

export class CommunicationPlugin extends RoundBasedPlugin<Round> {
  readonly manifest: PluginManifest = {
    id: 'how-do-they-feel',
    title: 'How do they feel?',
    description: 'Match a face to a situation.',
    domain: 'communication',
    version: '1.0.0',
    icon: picture('icon'),
  };

  protected createRounds({ level }: ActivityConfig, random: Random): Round[] {
    return shuffle(STORIES, random)
      .slice(0, ROUNDS)
      .map(({ story, art, feeling }) => {
        const wrong = FEELINGS.filter((item) => item !== feeling && !ALSO_FAIR[art]?.includes(item));
        const others = shuffle(wrong, random).slice(0, OPTIONS_BY_LEVEL[level] - 1);
        return { story, art, feeling, options: shuffle([feeling, ...others], random) };
      });
  }

  protected viewRound({ story, art, feeling, options }: Round): RoundView {
    return {
      kind: 'choose',
      prompt: `${story} How do they feel?`,
      stage: { pictures: [{ label: story, picture: picture(art) }] },
      tiles: options.map((item) => ({ id: item, label: item, picture: picture(item) })),
      hintTileIds: [feeling],
    };
  }

  protected markAnswer({ feeling }: Round, { tileId }: ActivityInput): Verdict {
    const correct = tileId === feeling;
    return {
      correct,
      message: correct ? `Yes, they feel ${feeling}.` : `That face is ${tileId}. Try again.`,
      roundComplete: correct,
    };
  }
}

export default new CommunicationPlugin();
