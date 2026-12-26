import { pictureLookup, RoundBasedPlugin, shuffle } from '@ppdk/shared-contracts';
import type { ActivityConfig, ActivityInput, PluginManifest, Random, RoundView, Verdict } from '@ppdk/shared-contracts';

const picture = pictureLookup(import.meta.glob<string>('./assets/*.svg', { eager: true, import: 'default' }));

const WEATHER = [
  { story: 'It is raining.', art: 'rain', answer: 'umbrella' },
  { story: 'It is very sunny.', art: 'sun', answer: 'sunglasses' },
  { story: 'It is snowing.', art: 'snow', answer: 'scarf' },
  { story: 'The sun is in your eyes.', art: 'sun', answer: 'cap' },
  { story: 'Your hands are cold in the snow.', art: 'snow', answer: 'gloves' },
];
/** Choices that would also be sensible, so they are left out of that question. */
const ALSO_FAIR: Record<string, string[]> = { umbrella: [], sunglasses: ['cap', 'umbrella'], scarf: ['gloves'], cap: ['sunglasses', 'umbrella'], gloves: ['scarf'] };
const ITEMS = WEATHER.map((item) => item.answer);
const OPTIONS_BY_LEVEL = { 1: 2, 2: 3, 3: 3 };

interface Round {
  story: string;
  art: string;
  answer: string;
  options: string[];
}

export class WeatherClothesPlugin extends RoundBasedPlugin<Round> {
  readonly manifest: PluginManifest = {
    id: 'weather-clothes',
    title: 'What do I need?',
    description: 'Choose what to take for the weather.',
    domain: 'life-social-skills',
    version: '1.0.0',
    icon: picture('icon'),
  };

  protected createRounds({ level }: ActivityConfig, random: Random): Round[] {
    return shuffle(WEATHER, random).map(({ story, art, answer }) => {
      const wrong = ITEMS.filter((item) => item !== answer && !ALSO_FAIR[answer]!.includes(item));
      const others = shuffle(wrong, random).slice(0, OPTIONS_BY_LEVEL[level] - 1);
      return { story, art, answer, options: shuffle([answer, ...others], random) };
    });
  }

  protected viewRound({ story, art, answer, options }: Round): RoundView {
    return {
      kind: 'choose',
      prompt: `${story} What do you need?`,
      stage: { pictures: [{ label: story, picture: picture(art) }] },
      tiles: options.map((item) => ({ id: item, label: item, picture: picture(item) })),
      hintTileIds: [answer],
    };
  }

  protected markAnswer({ answer }: Round, { tileId }: ActivityInput): Verdict {
    const correct = tileId === answer;
    return { correct, message: correct ? `Yes! Take the ${answer}.` : 'Look at the weather. Try again.', roundComplete: correct };
  }
}

export default new WeatherClothesPlugin();
