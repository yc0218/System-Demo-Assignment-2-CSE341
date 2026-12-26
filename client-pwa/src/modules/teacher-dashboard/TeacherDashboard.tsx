import { useCallback, useEffect, useState } from 'react';
import type { StudentOverview } from '@ppdk/shared-contracts';
import type { PluginRegistry } from '../../core/plugin-registry/PluginRegistry';
import { api, ApiRequestError } from '../../shared-ui/api';
import { picture } from '../../shared-ui/pictures';
import { Tabs } from '../../shared-ui/Tabs';
import type { StaffSession } from '../auth-sensory/AuthAndSensoryModule';
import { AssignmentsTab } from './AssignmentsTab';
import { ProgressTab } from './ProgressTab';
import { SensoryTab } from './SensoryTab';

const TABS = { progress: 'Progress and reports', activities: 'Activities', sensory: 'Sensory settings' };
type Tab = keyof typeof TABS;

export default function TeacherDashboard({ session, registry, onLogout }: { session: StaffSession; registry: PluginRegistry; onLogout: () => void }) {
  const { token } = session;
  const [students, setStudents] = useState<StudentOverview[]>();
  const [selectedId, setSelectedId] = useState<string>();
  const [tab, setTab] = useState<Tab>('progress');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setStudents(await api<StudentOverview[]>('GET', '/teacher/students', { token }));
      setError('');
    } catch (problem) {
      if (problem instanceof ApiRequestError && problem.status === 401) onLogout();
      else setError((problem as Error).message);
    }
  }, [token, onLogout]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = setInterval(() => void load(), 15_000);
    return () => clearInterval(timer);
  }, [load]);

  const selected = students?.find((student) => student.id === selectedId) ?? students?.[0];
  return (
    <div className="staff">
      <header className="staff-header">
        <p>PPDK Learning</p>
        <p>{session.user.displayName}, teacher</p>
        <button type="button" className="button" onClick={onLogout}>
          Log out
        </button>
      </header>
      <div className="teacher-layout">
        <nav className="class-list" aria-label="My class">
          <h2>My class</h2>
          {students?.map((student) => (
            <button key={student.id} type="button" aria-current={student.id === selected?.id} onClick={() => setSelectedId(student.id)}>
              <img src={picture(student.avatar)} alt="" />
              <strong>{student.displayName}</strong>
              <small>
                {student.activitiesCompleted} activities, {student.totalStars} stars
              </small>
            </button>
          ))}
          {error && <p className="error">{error}</p>}
        </nav>
        <main>
          {students?.length === 0 && <p>No children are in your class yet. An administrator can add them.</p>}
          {selected && (
            <>
              <div className="child-heading">
                <img src={picture(selected.avatar)} alt="" />
                <h1>{selected.displayName}</h1>
              </div>
              <Tabs tabs={TABS} selected={tab} onSelect={setTab} />
              {tab === 'progress' && <ProgressTab key={selected.id} token={token} studentId={selected.id} version={selected.activitiesCompleted} registry={registry} />}
              {tab === 'activities' && <AssignmentsTab key={selected.id} token={token} studentId={selected.id} registry={registry} />}
              {tab === 'sensory' && <SensoryTab key={selected.id} token={token} studentId={selected.id} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
