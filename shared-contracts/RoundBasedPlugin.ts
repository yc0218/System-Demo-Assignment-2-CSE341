import type {
  ActivityConfig,
  ActivityInput,
  CompletionMetrics,
  EvaluationResult,
  ExerciseView,
  IActivityPlugin,
  PluginManifest,
} from './IActivityPlugin';

/** Omit that keeps each member of the ExerciseView union intact. */
type WithoutProgress<T> = T extends unknown ? Omit<T, 'round' | 'totalRounds'> : never;
export type RoundView = WithoutProgress<ExerciseView>;

export interface Verdict {
  correct: boolean;
  message: string;
  roundComplete: boolean;
}

export type Random = () => number;

/** Small seeded generator (mulberry32), so a seed always gives the same questions. */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * Optional base class. It keeps score so that a new plug-in only has to write
 * its questions (createRounds), how a question looks (viewRound) and how an
 * answer is marked (markAnswer).
 */
export abstract class RoundBasedPlugin<Round> implements IActivityPlugin {
  abstract readonly manifest: PluginManifest;

  private rounds: Round[] = [];
  private index = 0;
  private attempts = 0;
  private roundsCompleted = 0;
  private correctFirstTry = 0;
  private mistakeInRound = false;

  protected abstract createRounds(config: ActivityConfig, random: Random): Round[];
  protected abstract viewRound(round: Round): RoundView;
  protected abstract markAnswer(round: Round, input: ActivityInput): Verdict;

  initializeModule(config: ActivityConfig): void {
    this.rounds = this.createRounds(config, seededRandom(config.seed));
    if (this.rounds.length === 0) throw new Error(`${this.manifest.id} created no rounds`);
    this.index = 0;
    this.attempts = 0;
    this.roundsCompleted = 0;
    this.correctFirstTry = 0;
    this.mistakeInRound = false;
  }

  renderExercise(): ExerciseView {
    return {
      ...this.viewRound(this.currentRound()),
      round: this.index + 1,
      totalRounds: this.rounds.length,
    };
  }

  evaluateResponse(input: ActivityInput): EvaluationResult {
    if (this.roundsCompleted === this.rounds.length) {
      throw new Error(`${this.manifest.id} is already complete`);
    }
    const verdict = this.markAnswer(this.currentRound(), input);
    this.attempts++;
    if (!verdict.correct) this.mistakeInRound = true;
    if (verdict.roundComplete) {
      this.roundsCompleted++;
      if (!this.mistakeInRound) this.correctFirstTry++;
      this.mistakeInRound = false;
      if (this.index < this.rounds.length - 1) this.index++;
    }
    return { ...verdict, activityComplete: this.roundsCompleted === this.rounds.length };
  }

  getCompletionMetrics(): CompletionMetrics {
    return {
      roundsTotal: this.rounds.length,
      roundsCompleted: this.roundsCompleted,
      correctFirstTry: this.correctFirstTry,
      attempts: this.attempts,
    };
  }

  private currentRound(): Round {
    const round = this.rounds[this.index];
    if (!round) throw new Error(`${this.manifest.id} was used before initializeModule()`);
    return round;
  }
}
