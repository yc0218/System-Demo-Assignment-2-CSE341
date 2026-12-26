import { LEARNING_DOMAINS, type IActivityPlugin, type PluginManifest } from '@ppdk/shared-contracts';

const REQUIRED_METHODS = ['initializeModule', 'renderExercise', 'evaluateResponse', 'getCompletionMetrics'] as const;

/** Lists what is wrong with a candidate plug-in. An empty list means it meets the contract. */
export function contractProblems(candidate: unknown): string[] {
  if (typeof candidate !== 'object' || candidate === null) return ['has no default export'];
  const plugin = candidate as Partial<IActivityPlugin>;
  const problems: string[] = REQUIRED_METHODS.filter((name) => typeof plugin[name] !== 'function').map((name) => `is missing ${name}()`);
  const manifest = plugin.manifest;
  if (!manifest) return [...problems, 'is missing its manifest'];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(manifest.id ?? '')) problems.push('needs a kebab-case manifest.id');
  if (!manifest.title) problems.push('needs a manifest.title');
  if (!manifest.version) problems.push('needs a manifest.version');
  if (!LEARNING_DOMAINS.includes(manifest.domain)) problems.push('needs a known manifest.domain');
  return problems;
}

export class PluginRegistry {
  private readonly plugins = new Map<string, IActivityPlugin>();
  /** Plug-ins that were refused, and why. The admin screen shows these. */
  readonly rejected: { source: string; problems: string[] }[] = [];

  /** Refuses a bad plug-in without throwing, so one mistake cannot stop the other activities. */
  register(candidate: unknown, source = 'unknown'): boolean {
    const problems = contractProblems(candidate);
    const plugin = candidate as IActivityPlugin;
    if (problems.length === 0 && this.plugins.has(plugin.manifest.id)) {
      problems.push(`uses the id "${plugin.manifest.id}", which is already taken`);
    }
    if (problems.length > 0) {
      this.rejected.push({ source, problems });
      return false;
    }
    this.plugins.set(plugin.manifest.id, plugin);
    return true;
  }

  getPlugin(pluginId: string): IActivityPlugin | undefined {
    return this.plugins.get(pluginId);
  }

  list(): PluginManifest[] {
    return [...this.plugins.values()].map((plugin) => plugin.manifest);
  }
}
