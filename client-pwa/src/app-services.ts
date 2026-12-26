import { discoverPlugins } from './core/plugin-registry/discoverPlugins';
import { LearningActivityEngine } from './core/engine/LearningActivityEngine';
import { AuthAndSensoryModule } from './modules/auth-sensory/AuthAndSensoryModule';
import { DeviceStore } from './modules/offline-sync/deviceStore';
import { LoginExpiredError, OfflineSyncManager } from './modules/offline-sync/OfflineSyncManager';
import { RewardSystemModule } from './modules/reward-system/RewardSystemModule';
import { ApiRequestError, sendLogs } from './shared-ui/api';

/** The one place where the modules of Figure 2.1 are created and connected. */
export async function createServices() {
  const store = await DeviceStore.open();
  const registry = discoverPlugins();
  const rewards = new RewardSystemModule();
  const sync = new OfflineSyncManager(store, async (token, logs) => {
    try {
      return await sendLogs(token, logs);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) throw new LoginExpiredError();
      throw error;
    }
  });
  const engine = new LearningActivityEngine({ registry, rewards, sync });
  const auth = new AuthAndSensoryModule(store);
  return { store, registry, rewards, sync, engine, auth, deviceId: await store.getDeviceId() };
}

export type Services = Awaited<ReturnType<typeof createServices>>;
