import { PluginRegistry } from './PluginRegistry';

/**
 * Finds every folder in activity-plugins/ that has an index.ts. No plug-in is
 * named here or anywhere else in the core: adding a folder adds an activity.
 */
export function discoverPlugins(): PluginRegistry {
  const modules = import.meta.glob<{ default?: unknown }>('../../activity-plugins/*/index.ts', { eager: true });
  const registry = new PluginRegistry();
  for (const [path, module] of Object.entries(modules)) registry.register(module.default, path.split('/').at(-2));
  return registry;
}
