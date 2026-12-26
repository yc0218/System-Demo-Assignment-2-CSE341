import { useState, type FormEvent } from 'react';
import type { AuthAndSensoryModule, StaffSession } from './AuthAndSensoryModule';

/** UC6. The server decides whether this is a teacher or an administrator. */
export function StaffLogin({ auth, onLogin }: { auth: AuthAndSensoryModule; onLogin: (session: StaffSession) => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      onLogin(await auth.staffLogin(String(form.get('email')), String(form.get('password'))));
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="staff staff-login">
      <form className="panel" onSubmit={(event) => void submit(event)}>
        <h1>Staff login</h1>
        <label>
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button button-main" disabled={busy}>
          Log in
        </button>
        <a href="#">Back to the children’s screen</a>
      </form>
    </main>
  );
}
