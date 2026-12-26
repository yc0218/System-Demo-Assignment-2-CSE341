import { lazy, Suspense, useEffect, useState } from 'react';
import type { SessionUser } from '@ppdk/shared-contracts';
import type { Services } from './app-services';
import type { StaffSession } from './modules/auth-sensory/AuthAndSensoryModule';
import { ChildLogin } from './modules/auth-sensory/ChildLogin';
import { StaffLogin } from './modules/auth-sensory/StaffLogin';
import { ChildApp } from './ChildApp';
import { EvidencePanel } from './shared-ui/EvidencePanel';

const TeacherDashboard = lazy(() => import('./modules/teacher-dashboard/TeacherDashboard'));
const AdminScreens = lazy(() => import('./modules/admin/AdminScreens'));

export function App({ services }: { services: Services }) {
  const [child, setChild] = useState<SessionUser | null>();
  const [staff, setStaff] = useState<StaffSession | null>(() => services.auth.currentStaff());
  const [staffArea, setStaffArea] = useState(() => location.hash === '#staff');

  useEffect(() => {
    void services.auth.currentChild().then((user) => setChild(user ?? null));
  }, [services]);

  useEffect(() => {
    const read = () => setStaffArea(location.hash === '#staff');
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  function staffLogout() {
    services.auth.staffLogout();
    setStaff(null);
  }

  let screen = null;
  if (staffArea) {
    if (!staff) screen = <StaffLogin auth={services.auth} onLogin={setStaff} />;
    else if (staff.user.role === 'admin') screen = <AdminScreens session={staff} registry={services.registry} onLogout={staffLogout} />;
    else screen = <TeacherDashboard session={staff} registry={services.registry} onLogout={staffLogout} />;
  } else if (child) {
    screen = <ChildApp key={child.id} child={child} services={services} onLogout={() => setChild(null)} />;
  } else if (child === null) {
    screen = <ChildLogin auth={services.auth} onLogin={setChild} />;
  }

  return (
    <>
      <Suspense fallback={<p className="loading">Opening…</p>}>{screen}</Suspense>
      <EvidencePanel sync={services.sync} />
    </>
  );
}
