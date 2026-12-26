import { useEffect, useState } from 'react';
import { PASSCODE_ICONS, type ChildCard, type PasscodeIcon, type SessionUser } from '@ppdk/shared-contracts';
import { BigButton } from '../../shared-ui/BigButton';
import { BackIcon } from '../../shared-ui/icons';
import { picture } from '../../shared-ui/pictures';
import type { AuthAndSensoryModule } from './AuthAndSensoryModule';

/** UC1. No reading or typing: tap your picture, then your three secret pictures. */
export function ChildLogin({ auth, onLogin }: { auth: AuthAndSensoryModule; onLogin: (user: SessionUser) => void }) {
  const [children, setChildren] = useState<ChildCard[]>();
  const [online, setOnline] = useState(true);
  const [chosen, setChosen] = useState<ChildCard>();

  useEffect(() => {
    const load = () =>
      void auth.listChildren().then((result) => {
        setChildren(result.children);
        setOnline(result.online);
      });
    load();
    window.addEventListener('online', load);
    return () => window.removeEventListener('online', load);
  }, [auth]);

  if (chosen) return <PasscodePad auth={auth} child={chosen} onBack={() => setChosen(undefined)} onLogin={onLogin} />;
  return (
    <main className="child-screen login">
      <h1>Who is learning today?</h1>
      {!online && <p className="notice">The Wi-Fi is off. A teacher needs to turn it on before a new child can log in.</p>}
      {children?.length === 0 && online && <p className="notice">No children yet. An administrator can add them.</p>}
      <ul className="face-grid">
        {children?.map((child) => (
          <li key={child.id}>
            <button type="button" className="face-card" onClick={() => setChosen(child)}>
              <img src={picture(child.avatar)} alt="" />
              <span>{child.displayName}</span>
            </button>
          </li>
        ))}
      </ul>
      <a className="staff-link" href="#staff">
        Staff login
      </a>
    </main>
  );
}

function PasscodePad({ auth, child, onBack, onLogin }: { auth: AuthAndSensoryModule; child: ChildCard; onBack: () => void; onLogin: (user: SessionUser) => void }) {
  const [icons, setIcons] = useState<PasscodeIcon[]>([]);
  const [message, setMessage] = useState('');

  async function tap(icon: PasscodeIcon) {
    if (icons.length === 3) return;
    const next = [...icons, icon];
    setIcons(next);
    setMessage('');
    if (next.length < 3) return;
    try {
      onLogin(await auth.pictureLogin(child.id, next));
    } catch (error) {
      setMessage((error as Error).message);
      setIcons([]);
    }
  }

  return (
    <main className="child-screen login">
      <header className="child-bar">
        <BigButton icon={<BackIcon />} onClick={onBack}>
          Back
        </BigButton>
      </header>
      <h1>
        <img src={picture(child.avatar)} alt="" /> {child.displayName}, tap your 3 pictures
      </h1>
      <ol className="passcode-slots" aria-label={`${icons.length} of 3 pictures chosen`}>
        {[0, 1, 2].map((slot) => (
          <li key={slot}>{icons[slot] && <img src={picture(icons[slot])} alt="" />}</li>
        ))}
      </ol>
      <p className="login-message" role="status">
        {message}
      </p>
      <div className="passcode-pad">
        {PASSCODE_ICONS.map((icon) => (
          <button key={icon} type="button" className="passcode-key" aria-label={icon} disabled={icons.length === 3} onClick={() => void tap(icon)}>
            <img src={picture(icon)} alt="" />
          </button>
        ))}
      </div>
    </main>
  );
}
