import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AVATARS, PASSCODE_ICONS, type Role, type UpdateUserInput, type UserRecord } from '@ppdk/shared-contracts';
import { api, ApiRequestError } from '../../shared-ui/api';
import type { StaffSession } from '../auth-sensory/AuthAndSensoryModule';

const ROLE_LABELS: Record<Role, string> = { student: 'Child', teacher: 'Teacher', admin: 'Administrator' };

/** UC11. */
export function PeopleTab({ session, onLogout }: { session: StaffSession; onLogout: () => void }) {
  const { token } = session;
  const [users, setUsers] = useState<UserRecord[]>();
  const [editing, setEditing] = useState<UserRecord>();
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      setUsers(await api<UserRecord[]>('GET', '/admin/users', { token }));
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) onLogout();
      else setMessage((error as Error).message);
    }
  }, [token, onLogout]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function update(user: UserRecord, changes: UpdateUserInput, done: string) {
    try {
      await api('PATCH', `/admin/users/${user.id}`, { token, body: changes });
      setMessage(done);
      setEditing(undefined);
      await load();
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  const teachers = users?.filter((user) => user.role === 'teacher' && user.active) ?? [];
  return (
    <>
      <section className="panel">
        <h2>Accounts</h2>
        <p role="status">{message}</p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Email or teacher</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users?.map((user) => (
                <tr key={user.id} className={user.active ? '' : 'state-off'}>
                  <td>{user.displayName}</td>
                  <td>
                    {user.role === 'student' || user.id === session.user.id ? (
                      ROLE_LABELS[user.role]
                    ) : (
                      <select
                        aria-label={`Role of ${user.displayName}`}
                        value={user.role}
                        onChange={(event) => {
                          const role = event.target.value as 'teacher' | 'admin';
                          void update(user, { role }, `${user.displayName} is now ${ROLE_LABELS[role].toLowerCase()}`);
                        }}
                      >
                        <option value="teacher">Teacher</option>
                        <option value="admin">Administrator</option>
                      </select>
                    )}
                  </td>
                  <td>
                    {user.role === 'student' ? (
                      <select
                        aria-label={`Teacher of ${user.displayName}`}
                        value={user.teacherId ?? ''}
                        onChange={(event) => void update(user, { teacherId: event.target.value || null }, `Changed the teacher of ${user.displayName}`)}
                      >
                        <option value="">No teacher</option>
                        {teachers.map((teacher) => (
                          <option key={teacher.id} value={teacher.id}>
                            {teacher.displayName}
                          </option>
                        ))}
                      </select>
                    ) : (
                      user.email
                    )}
                  </td>
                  <td>{user.active ? 'Active' : 'Turned off'}</td>
                  <td>
                    <button type="button" className="button" aria-label={`Edit ${user.displayName}`} onClick={() => setEditing(user)}>
                      Edit
                    </button>{' '}
                    {user.id !== session.user.id && (
                      <button
                        type="button"
                        className="button"
                        aria-label={`${user.active ? 'Turn off' : 'Turn on'} ${user.displayName}`}
                        onClick={() => void update(user, { active: !user.active }, `${user.displayName} is turned ${user.active ? 'off' : 'on'}`)}
                      >
                        {user.active ? 'Turn off' : 'Turn on'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {editing && <EditUser key={editing.id} user={editing} onSave={(changes) => void update(editing, changes, `Saved ${editing.displayName}`)} onCancel={() => setEditing(undefined)} />}
      <AddUser token={token} teachers={teachers} onAdded={() => void load()} />
    </>
  );
}

function PasscodeFields() {
  return (
    <fieldset>
      <legend>Three secret pictures</legend>
      <div className="passcode-field">
        {[0, 1, 2].map((slot) => (
          <select key={slot} name="passcode" aria-label={`Picture ${slot + 1}`} defaultValue={PASSCODE_ICONS[slot]}>
            {PASSCODE_ICONS.map((icon) => (
              <option key={icon}>{icon}</option>
            ))}
          </select>
        ))}
      </div>
    </fieldset>
  );
}

function EditUser({ user, onSave, onCancel }: { user: UserRecord; onSave: (changes: UpdateUserInput) => void; onCancel: () => void }) {
  const [newSecret, setNewSecret] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const changes: UpdateUserInput = { displayName: String(form.get('displayName')) };
    if (newSecret && user.role === 'student') changes.passcode = form.getAll('passcode') as UpdateUserInput['passcode'];
    if (newSecret && user.role !== 'student') changes.password = String(form.get('password'));
    onSave(changes);
  }
  return (
    <form className="panel" onSubmit={submit}>
      <h2>Edit {user.displayName}</h2>
      <div className="form-grid">
        <label>
          Name
          <input name="displayName" defaultValue={user.displayName} maxLength={80} required />
        </label>
        {!newSecret && (
          <button type="button" className="button" onClick={() => setNewSecret(true)}>
            {user.role === 'student' ? 'Choose new pictures' : 'Set a new password'}
          </button>
        )}
        {newSecret && user.role === 'student' && <PasscodeFields />}
        {newSecret && user.role !== 'student' && (
          <label>
            New password
            <input name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" required />
          </label>
        )}
      </div>
      <div className="form-actions">
        <button className="button button-main">Save account</button>
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function AddUser({ token, teachers, onAdded }: { token: string; teachers: UserRecord[]; onAdded: () => void }) {
  const [role, setRole] = useState<Role>('student');
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const displayName = String(form.get('displayName'));
    const body =
      role === 'student'
        ? { role, displayName, avatar: form.get('avatar'), passcode: form.getAll('passcode'), teacherId: form.get('teacherId') || null }
        : { role, displayName, email: form.get('email'), password: form.get('password') };
    try {
      await api('POST', '/admin/users', { token, body });
      setMessage(`Added ${displayName}`);
      element.reset();
      onAdded();
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  return (
    <form className="panel" onSubmit={(event) => void submit(event)}>
      <h2>Add a person</h2>
      <div className="form-grid">
        <label>
          Role
          <select value={role} onChange={(event) => setRole(event.target.value as Role)}>
            {Object.entries(ROLE_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Name
          <input name="displayName" maxLength={80} required />
        </label>
        {role === 'student' ? (
          <>
            <label>
              Picture
              <select name="avatar">
                {AVATARS.map((avatar) => (
                  <option key={avatar}>{avatar}</option>
                ))}
              </select>
            </label>
            <label>
              Teacher
              <select name="teacherId">
                <option value="">No teacher</option>
                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.displayName}
                  </option>
                ))}
              </select>
            </label>
            <PasscodeFields />
          </>
        ) : (
          <>
            <label>
              Email
              <input name="email" type="email" autoComplete="off" required />
            </label>
            <label>
              Password
              <input name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" required />
            </label>
          </>
        )}
      </div>
      <div className="form-actions">
        <button className="button button-main">Add person</button>
        <p role="status">{message}</p>
      </div>
    </form>
  );
}
