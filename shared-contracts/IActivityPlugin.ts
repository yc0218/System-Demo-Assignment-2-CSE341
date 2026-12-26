/**
 * The plug-in contract (Assignment 1, Figure 2.1).
 *
 * A plug-in describes an exercise as data. It never touches the screen, the
 * network or storage. The LearningActivityEngine draws what renderExercise()
 * returns, so touch-target size, contrast, motion, volume and speech are
 * decided once in the engine and every plug-in inherits them.
 */

export const LEARNING_DOMAINS = [
  'literacy',
  'numeracy',
  'cognitive',
  'communication',
  'life-social-skills',
] as const;

export type LearningDomain = (typeof LEARNING_DOMAINS)[number];

export const DOMAIN_LABELS: Record<LearningDomain, string> = {
  literacy: 'Literacy',
  numeracy: 'Numeracy',
  cognitive: 'Cognitive',
  communication: 'Communication',
  'life-social-skills': 'Life and social skills',
};

export type Level = 1 | 2 | 3;

export interface PluginManifest {
  /** Unique, kebab-case. The database, assignments and logs all use this id. */
  id: string;
  title: string;
  description: string;
  domain: LearningDomain;
  version: string;
  /** URL of the picture shown on the child's schedule. */
  icon: string;
}

/** Something the child can tap or drag. */
export interface Tile {
  id: string;
  /** Read aloud, shown under the picture and used by screen readers. */
  label: string;
  picture?: string;
  /** Large text shown when there is no picture, such as a letter. */
  text?: string;
  hideLabel?: boolean;
}

export interface Stage {
  /** Pictures shown above the answers. null draws an empty "what goes here?" slot. */
  pictures?: (Pick<Tile, 'label' | 'picture' | 'text'> | null)[];
}

interface BaseExercise {
  /** One short instruction, shown and spoken. */
  prompt: string;
  tiles: Tile[];
  stage?: Stage;
  /** Tiles the engine highlights when the child needs help. */
  hintTileIds: string[];
  round: number;
  totalRounds: number;
}

export type ExerciseView =
  /** Tap one answer. */
  | (BaseExercise & { kind: 'choose' })
  /** Move tiles into a container until there are enough. Tap or drag. */
  | (BaseExercise & {
      kind: 'collect';
      container: { label: string; picture: string };
      needed: number;
      collectedTileIds: string[];
    })
  /** Tap or drag tiles into the right order. */
  | (BaseExercise & { kind: 'order'; placedTileIds: string[] });

export interface ActivityConfig {
  level: Level;
  /** The same seed gives the same questions, which makes plug-ins testable. */
  seed: number;
}

export interface ActivityInput {
  tileId: string;
}

export interface EvaluationResult {
  correct: boolean;
  /** Short feedback, shown and spoken. */
  message: string;
  roundComplete: boolean;
  activityComplete: boolean;
}

export interface CompletionMetrics {
  roundsTotal: number;
  roundsCompleted: number;
  /** Rounds finished with no wrong answer. */
  correctFirstTry: number;
  attempts: number;
}

export interface IActivityPlugin {
  readonly manifest: PluginManifest;
  initializeModule(config: ActivityConfig): void;
  renderExercise(): ExerciseView;
  evaluateResponse(input: ActivityInput): EvaluationResult;
  getCompletionMetrics(): CompletionMetrics;
}
