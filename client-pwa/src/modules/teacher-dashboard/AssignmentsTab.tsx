import { useEffect, useState } from 'react';
import { DOMAIN_LABELS, type Assignment, type Level, type PluginRecord } from '@ppdk/shared-contracts';
import type { PluginRegistry } from '../../core/plugin-registry/PluginRegistry';
import { api } from '../../shared-ui/api';

interface Row {
  plugin: PluginRecord;
  assigned: boolean;
  level: Level;
}

/** UC8. The order here is the order on the child's schedule. */
export function AssignmentsTab({ token, studentId, registry }: { token: string; studentId: string; registry: PluginRegistry }) {
  const [rows, setRows] = useState<Row[]>();
  const [message, setMessage] = useState('');
  const path = `/teacher/students/${studentId}/assignments`;

  useEffect(() => {
    Promise.all([api<PluginRecord[]>('GET', '/teacher/plugins', { token }), api<Assignment[]>('GET', path, { token })])
      .then(([plugins, assignments]) => {
        const position = (id: string) => {
          const index = assignments.findIndex((item) => item.pluginId === id);
          return index === -1 ? Infinity : index;
        };
        setRows(
          plugins
            .map((plugin) => {
              const assignment = assignments.find((item) => item.pluginId === plugin.id);
              return { plugin, assigned: Boolean(assignment), level: assignment?.level ?? 1 };
            })
            .sort((a, b) => (position(a.plugin.id) === position(b.plugin.id) ? 0 : position(a.plugin.id) - position(b.plugin.id))),
        );
      })
      .catch((error: Error) => setMessage(error.message));
  }, [token, path]);

  if (!rows) return <p>{message || 'Loading…'}</p>;

  function change(index: number, changes: Partial<Row>) {
    setRows(rows!.map((row, i) => (i === index ? { ...row, ...changes } : row)));
    setMessage('');
  }
  function move(index: number, by: number) {
    const next = [...rows!];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    setRows(next);
    setMessage('');
  }
  async function save() {
    const assignments = rows!.filter((row) => row.assigned).map((row) => ({ pluginId: row.plugin.id, level: row.level }));
    try {
      await api('PUT', path, { token, body: { assignments } });
      setMessage('Saved. The child sees it the next time the tablet is online.');
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  return (
    <section className="panel">
      <h2>Activities on the schedule</h2>
      {rows.map(({ plugin, assigned, level }, index) => {
        const manifest = registry.getPlugin(plugin.id)?.manifest;
        return (
          <div className="assign-row" key={plugin.id}>
            <input id={`use-${plugin.id}`} type="checkbox" checked={assigned} onChange={(event) => change(index, { assigned: event.target.checked })} />
            {manifest ? <img src={manifest.icon} alt="" /> : <span />}
            <label htmlFor={`use-${plugin.id}`}>
              <strong>{plugin.title}</strong>
              <p>
                {DOMAIN_LABELS[plugin.domain]}. {plugin.description}
              </p>
            </label>
            <select aria-label={`Level for ${plugin.title}`} value={level} disabled={!assigned} onChange={(event) => change(index, { level: Number(event.target.value) as Level })}>
              <option value={1}>Level 1, easy</option>
              <option value={2}>Level 2, medium</option>
              <option value={3}>Level 3, hard</option>
            </select>
            <span className="move">
              <button type="button" className="button" aria-label={`Move ${plugin.title} up`} disabled={index === 0} onClick={() => move(index, -1)}>
                ↑
              </button>
              <button type="button" className="button" aria-label={`Move ${plugin.title} down`} disabled={index === rows.length - 1} onClick={() => move(index, 1)}>
                ↓
              </button>
            </span>
          </div>
        );
      })}
      <div className="form-actions">
        <button type="button" className="button button-main" onClick={() => void save()}>
          Save activities
        </button>
        <p role="status">{message}</p>
      </div>
    </section>
  );
}
