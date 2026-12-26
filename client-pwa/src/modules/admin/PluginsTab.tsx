import { useCallback, useEffect, useState } from 'react';
import { DOMAIN_LABELS, type PluginManifest, type PluginRecord } from '@ppdk/shared-contracts';
import type { PluginRegistry } from '../../core/plugin-registry/PluginRegistry';
import { api } from '../../shared-ui/api';

/** UC12. Compares the plug-ins found in this build with those the centre has registered. */
export function PluginsTab({ token, registry }: { token: string; registry: PluginRegistry }) {
  const [records, setRecords] = useState<PluginRecord[]>();
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      setRecords(await api<PluginRecord[]>('GET', '/admin/plugins', { token }));
    } catch (error) {
      setMessage((error as Error).message);
    }
  }, [token]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function run(action: () => Promise<unknown>, done: string) {
    try {
      await action();
      setMessage(done);
      await load();
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  const register = ({ id, title, description, domain, version }: PluginManifest) =>
    run(() => api('POST', '/admin/plugins', { token, body: { id, title, description, domain, version } }), `Registered ${title}. Teachers can assign it now.`);
  const enable = (record: PluginRecord, enabled: boolean) =>
    run(() => api('PATCH', `/admin/plugins/${record.id}`, { token, body: { enabled } }), `${record.title} is turned ${enabled ? 'on' : 'off'}`);

  if (!records) return <p>{message || 'Loading…'}</p>;
  const installed = registry.list();
  const missing = records.filter((record) => !registry.getPlugin(record.id));
  return (
    <section className="panel">
      <h2>Learning activities</h2>
      <p>New activities appear here by themselves once they are added to the app. Register one to let teachers assign it.</p>
      <p role="status">{message}</p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Activity</th>
              <th>Area</th>
              <th>Version</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {installed.map((manifest) => {
              const record = records.find((item) => item.id === manifest.id);
              const outdated = record && record.version !== manifest.version;
              return (
                <tr key={manifest.id}>
                  <td>
                    <strong>{manifest.title}</strong>
                    <br />
                    {manifest.description}
                  </td>
                  <td>{DOMAIN_LABELS[manifest.domain]}</td>
                  <td>{manifest.version}</td>
                  <td>{!record ? 'New, not registered' : record.enabled ? 'On' : 'Turned off'}</td>
                  <td>
                    {!record || outdated ? (
                      <button type="button" className="button button-main" aria-label={`Register ${manifest.title}`} onClick={() => void register(manifest)}>
                        {outdated ? 'Update' : 'Register'}
                      </button>
                    ) : (
                      <button type="button" className="button" aria-label={`${record.enabled ? 'Turn off' : 'Turn on'} ${manifest.title}`} onClick={() => void enable(record, !record.enabled)}>
                        {record.enabled ? 'Turn off' : 'Turn on'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {missing.length > 0 && <p>Registered but not in this version of the app: {missing.map((record) => record.title).join(', ')}.</p>}
      {registry.rejected.map((item) => (
        <p key={item.source} className="error">
          “{item.source}” was not loaded: it {item.problems.join(', ')}.
        </p>
      ))}
    </section>
  );
}
