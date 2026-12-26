import { useEffect, useState } from 'react';
import type { SensoryProfile } from '@ppdk/shared-contracts';
import { api } from '../../shared-ui/api';
import { playCue } from '../../shared-ui/audio';
import { picture } from '../../shared-ui/pictures';
import { speak } from '../../shared-ui/speech';

/** UC7. The preview uses the child's real styles, so what the teacher sees is what the child gets. */
export function SensoryTab({ token, studentId }: { token: string; studentId: string }) {
  const [profile, setProfile] = useState<SensoryProfile>();
  const [message, setMessage] = useState('');
  const [previewKey, setPreviewKey] = useState(0);
  const path = `/teacher/students/${studentId}/sensory-profile`;

  useEffect(() => {
    api<SensoryProfile>('GET', path, { token })
      .then(setProfile)
      .catch((error: Error) => setMessage(error.message));
  }, [token, path]);

  if (!profile) return <p>{message || 'Loading…'}</p>;

  function change(changes: Partial<SensoryProfile>) {
    setProfile({ ...profile!, ...changes });
    setMessage('');
  }
  async function save() {
    try {
      await api('PUT', path, { token, body: profile });
      setMessage('Saved. It applies the next time the tablet is online.');
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  const volume = Math.round(profile.volumeCap * 100);
  return (
    <div className="sensory">
      <section className="panel">
        <h2>Sensory settings</h2>
        <label className="switch-row">
          <input type="checkbox" checked={profile.highContrast} onChange={(event) => change({ highContrast: event.target.checked })} />
          High contrast
          <small>White and yellow on black, with thicker outlines</small>
        </label>
        <label className="switch-row">
          <input type="checkbox" checked={profile.reducedMotion} onChange={(event) => change({ reducedMotion: event.target.checked })} />
          Less movement
          <small>Pictures and stars appear without moving</small>
        </label>
        <label className="switch-row">
          <input type="checkbox" checked={profile.speakPrompts} onChange={(event) => change({ speakPrompts: event.target.checked })} />
          Read instructions aloud
          <small>Every question and answer is spoken</small>
        </label>
        <label className="switch-row">
          <span />
          <span>Loudest sound: {volume === 0 ? 'silent' : `${volume}%`}</span>
          <span />
          <input type="range" min={0} max={100} step={5} value={volume} onChange={(event) => change({ volumeCap: Number(event.target.value) / 100 })} />
        </label>
        <div className="form-actions">
          <button type="button" className="button button-main" onClick={() => void save()}>
            Save settings
          </button>
          <p role="status">{message}</p>
        </div>
      </section>
      <section>
        <div className="preview" data-contrast={profile.highContrast ? 'high' : 'normal'} data-motion={profile.reducedMotion ? 'reduced' : 'normal'}>
          <button
            type="button"
            className={`tile ${previewKey ? 'tile-right' : ''}`}
            onClick={() => {
              setPreviewKey(previewKey + 1);
              playCue('correct', profile.volumeCap);
              setTimeout(() => speak('Yes! Well done.', profile), 450);
            }}
          >
            <span className="tile-face" key={previewKey}>
              <img src={picture('apple')} alt="" />
            </span>
            <span className="tile-label">Tap to try</span>
          </button>
        </div>
      </section>
    </div>
  );
}
