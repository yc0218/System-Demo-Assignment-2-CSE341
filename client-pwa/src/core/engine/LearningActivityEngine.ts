import type {
  ActivityLog,
  BadgeId,
  CompletionMetrics,
  EvaluationResult,
  ExerciseView,
  IActivityPlugin,
  Level,
  PluginManifest,
  RewardSummary,
} from '@ppdk/shared-contracts';

/* The engine names what it needs. The real modules are passed in by the app, and fakes by the tests. */
export interface PluginSource {
  getPlugin(pluginId: string): IActivityPlugin | undefined;
}
export interface RewardCalculator {
  calculateStars(metrics: CompletionMetrics): 1 | 2 | 3;
  awardBadges(before: RewardSummary, activity: { stars: number; metrics: CompletionMetrics; manifest: PluginManifest }): BadgeId[];
}
export interface ActivityLogStore {
  enqueue(log: ActivityLog): Promise<void>;
}

export interface EngineDependencies {
  registry: PluginSource;
  rewards: RewardCalculator;
  sync: ActivityLogStore;
}

export interface ActivitySession {
  studentId: string;
  deviceId: string;
  pluginId: string;
  level: Level;
  rewardsSoFar: RewardSummary;
  seed?: number;
}

export interface Completion {
  log: ActivityLog;
  /** Settles once the result is on the device's disk. Feedback never waits for it. */
  saved: Promise<void>;
}

export interface Response extends EvaluationResult {
  completion?: Completion;
}

const MISTAKES_BEFORE_HINT = 2;

/** The microkernel. It runs any plug-in that meets the contract and knows none of them by name. */
export class LearningActivityEngine {
  private plugin?: IActivityPlugin;
  private session?: ActivitySession;
  private startedAt = 0;
  private hintsUsed = 0;
  private mistakes = 0;
  private hintVisible = false;

  constructor(
    private readonly dependencies: EngineDependencies,
    private readonly now: () => number = Date.now,
  ) {}

  loadActivity(session: ActivitySession): ExerciseView {
    const plugin = this.dependencies.registry.getPlugin(session.pluginId);
    if (!plugin) throw new Error(`"${session.pluginId}" is not installed on this device`);
    plugin.initializeModule({ level: session.level, seed: session.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]! });
    this.plugin = plugin;
    this.session = session;
    this.startedAt = this.now();
    this.hintsUsed = 0;
    this.resetHint();
    return plugin.renderExercise();
  }

  getExercise(): ExerciseView {
    return this.requirePlugin().renderExercise();
  }

  isHintVisible(): boolean {
    return this.hintVisible;
  }

  showHint(): void {
    if (this.hintVisible) return;
    this.hintVisible = true;
    this.hintsUsed++;
  }

  /** The feedback path (Figure 3.1, steps 1 to 6). Everything here is synchronous and on the device. */
  respond(tileId: string): Response {
    const result = this.requirePlugin().evaluateResponse({ tileId });
    if (result.correct) this.resetHint();
    else if (++this.mistakes >= MISTAKES_BEFORE_HINT) this.showHint();
    return result.activityComplete ? { ...result, completion: this.completeActivity() } : result;
  }

  private completeActivity(): Completion {
    const { rewards, sync } = this.dependencies;
    const { manifest } = this.requirePlugin();
    const metrics = this.requirePlugin().getCompletionMetrics();
    const stars = rewards.calculateStars(metrics);
    const badges = rewards.awardBadges(this.session!.rewardsSoFar, { stars, metrics, manifest });
    const log = this.captureTelemetry(manifest, metrics, stars, badges);
    // Step 7: hand over to the persistence path without waiting for it.
    return { log, saved: sync.enqueue(log) };
  }

  private captureTelemetry(manifest: PluginManifest, metrics: CompletionMetrics, stars: number, badges: BadgeId[]): ActivityLog {
    const { studentId, deviceId, level } = this.session!;
    return {
      logId: crypto.randomUUID(),
      studentId,
      deviceId,
      pluginId: manifest.id,
      pluginVersion: manifest.version,
      domain: manifest.domain,
      level,
      roundsTotal: metrics.roundsTotal,
      correctFirstTry: metrics.correctFirstTry,
      attempts: metrics.attempts,
      hintsUsed: this.hintsUsed,
      durationMs: Math.max(0, Math.min(this.now() - this.startedAt, 4 * 60 * 60 * 1000)),
      stars,
      badges,
      completedAt: new Date(this.now()).toISOString(),
    };
  }

  private resetHint(): void {
    this.mistakes = 0;
    this.hintVisible = false;
  }

  private requirePlugin(): IActivityPlugin {
    if (!this.plugin) throw new Error('Call loadActivity() first');
    return this.plugin;
  }
}
