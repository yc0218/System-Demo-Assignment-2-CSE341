import '@fontsource/lexend/400.css';
import '@fontsource/lexend/600.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './shared-ui/styles/tokens.css';
import './shared-ui/styles/child.css';
import './shared-ui/styles/staff.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createServices } from './app-services';
import { prepareAudio } from './shared-ui/audio';

const services = await createServices();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App services={services} />
  </StrictMode>,
);
void prepareAudio();
void services.sync.start();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const isUpdate = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (isUpdate) reloadWhenIdle();
  });
  void navigator.serviceWorker.register('/sw.js').catch((error: unknown) => console.warn('Offline copy not installed:', error));
}

/** Moves to a new version of the app, but never in the middle of an activity or a form. */
function reloadWhenIdle() {
  if (document.querySelector('.schedule, .login, .staff-login')) location.reload();
  else setTimeout(reloadWhenIdle, 1000);
}
