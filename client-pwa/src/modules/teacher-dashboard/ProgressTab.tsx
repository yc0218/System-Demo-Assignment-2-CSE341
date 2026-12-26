import { useEffect, useState } from 'react';
import type { ReportData, StudentProgress } from '@ppdk/shared-contracts';
import type { PluginRegistry } from '../../core/plugin-registry/PluginRegistry';
import { api } from '../../shared-ui/api';
import { DomainChart, WeekChart } from './charts';
import { downloadCsv, downloadPdf } from './reportExport';

interface Props {
  token: string;
  studentId: string;
  /** Changes when a new result arrives, which reloads the charts. */
  version: number;
  registry: PluginRegistry;
}

/** UC9 and UC10. */
export function ProgressTab({ token, studentId, version, registry }: Props) {
  const [progress, setProgress] = useState<StudentProgress>();
  const [message, setMessage] = useState('');

  useEffect(() => {
    api<StudentProgress>('GET', `/teacher/students/${studentId}/progress`, { token })
      .then(setProgress)
      .catch((error: Error) => setMessage(error.message));
  }, [token, studentId, version]);

  async function exportReport(save: typeof downloadCsv | typeof downloadPdf) {
    setMessage('Preparing the report…');
    try {
      const report = await api<ReportData>('GET', `/teacher/students/${studentId}/report`, { token });
      const file = await save(report, (id) => registry.getPlugin(id)?.manifest.title ?? id);
      setMessage(`Saved ${file}`);
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  if (!progress) return <p>{message || 'Loading…'}</p>;
  const { totals, byDomain, byWeek, devices } = progress;
  return (
    <>
      <dl className="totals">
        <div>
          <dt>Activities</dt>
          <dd>{totals.activities}</dd>
        </div>
        <div>
          <dt>Stars</dt>
          <dd>{totals.stars}</dd>
        </div>
        <div>
          <dt>Minutes learning</dt>
          <dd>{totals.minutes}</dd>
        </div>
        <div>
          <dt>Right first time</dt>
          <dd>{totals.accuracy === null ? 'No data' : `${totals.accuracy}%`}</dd>
        </div>
      </dl>
      <div className="charts">
        <section className="panel">
          <h2>By area</h2>
          <p className="chart-note">Questions answered right the first time</p>
          <DomainChart rows={byDomain} />
        </section>
        <section className="panel">
          <h2>By week</h2>
          <p className="chart-note">Questions answered right the first time, all areas</p>
          <WeekChart rows={byWeek} />
        </section>
      </div>
      <div className="form-actions">
        <button type="button" className="button button-main" onClick={() => void exportReport(downloadPdf)}>
          Download PDF report
        </button>
        <button type="button" className="button" onClick={() => void exportReport(downloadCsv)}>
          Download CSV
        </button>
        <p role="status">{message}</p>
      </div>
      <details>
        <summary>Devices and last sync</summary>
        <table>
          <thead>
            <tr>
              <th>Device</th>
              <th>Last synced</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((device) => (
              <tr key={device.deviceId}>
                <td>Tablet {device.deviceId.slice(0, 4)}</td>
                <td>{new Date(device.lastSyncedAt).toLocaleString('en-MY')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <p className="quiet">
        {devices[0]
          ? `Last synced ${new Date(devices[0].lastSyncedAt).toLocaleString('en-MY')}. Newer results may still be on a tablet that is offline.`
          : 'Nothing has been synced yet.'}
      </p>
    </>
  );
}
