import { useState } from 'react';
import type { PluginRegistry } from '../../core/plugin-registry/PluginRegistry';
import { Tabs } from '../../shared-ui/Tabs';
import type { StaffSession } from '../auth-sensory/AuthAndSensoryModule';
import { PeopleTab } from './PeopleTab';
import { PluginsTab } from './PluginsTab';

const TABS = { people: 'People and roles', plugins: 'Activities' };

export default function AdminScreens({ session, registry, onLogout }: { session: StaffSession; registry: PluginRegistry; onLogout: () => void }) {
  const [tab, setTab] = useState<keyof typeof TABS>('people');
  return (
    <div className="staff">
      <header className="staff-header">
        <p>PPDK Learning</p>
        <p>{session.user.displayName}, administrator</p>
        <button type="button" className="button" onClick={onLogout}>
          Log out
        </button>
      </header>
      <main className="admin-layout">
        <h1>Administration</h1>
        <Tabs tabs={TABS} selected={tab} onSelect={setTab} />
        {tab === 'people' ? <PeopleTab session={session} onLogout={onLogout} /> : <PluginsTab token={session.token} registry={registry} />}
      </main>
    </div>
  );
}
