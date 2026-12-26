import type { ExerciseView, IActivityPlugin, Level } from './IActivityPlugin';

/** Plays a plug-in to the end by following its own hints. Plug-in tests use it. */
export function playThrough(plugin: IActivityPlugin, level: Level, seed: number): ExerciseView[] {
  const views: ExerciseView[] = [];
  plugin.initializeModule({ level, seed });
  for (let step = 0; step < 500; step++) {
    const view = plugin.renderExercise();
    views.push(view);
    const tileId = view.hintTileIds[0];
    if (!tileId) throw new Error('A round has no hint, so it cannot be solved');
    const result = plugin.evaluateResponse({ tileId });
    if (!result.correct) throw new Error(`The hint "${tileId}" was marked wrong`);
    if (result.activityComplete) return views;
  }
  throw new Error('The activity never finishes');
}

/** Checks every plug-in should pass, whatever its content. Returns the problems found. */
export function checkPlugin(plugin: IActivityPlugin): string[] {
  const problems: string[] = [];
  for (const level of [1, 2, 3] as const) {
    for (let seed = 1; seed <= 40; seed++) {
      const where = `level ${level}, seed ${seed}`;
      try {
        const views = playThrough(plugin, level, seed);
        const { roundsTotal, roundsCompleted, correctFirstTry, attempts } = plugin.getCompletionMetrics();
        if (roundsCompleted !== roundsTotal || correctFirstTry !== roundsTotal) problems.push(`${where}: a perfect game was not scored as perfect`);
        if (attempts !== views.length) problems.push(`${where}: attempts were miscounted`);
        for (const view of views) {
          const ids = view.tiles.map((tile) => tile.id);
          if (new Set(ids).size !== ids.length) problems.push(`${where}: two tiles share an id`);
          if (view.tiles.some((tile) => !tile.label || (!tile.picture && !tile.text))) problems.push(`${where}: a tile has no label or picture`);
          if (view.prompt.length > 60) problems.push(`${where}: the prompt is too long for a child`);
        }
      } catch (error) {
        problems.push(`${where}: ${(error as Error).message}`);
      }
    }
  }
  return problems;
}
