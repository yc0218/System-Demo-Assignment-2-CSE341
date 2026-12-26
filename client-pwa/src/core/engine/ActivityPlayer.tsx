import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { ActivityLog, ExerciseView, SensoryProfile } from '@ppdk/shared-contracts';
import { RewardScreen } from '../../modules/reward-system/RewardScreen';
import { playCue } from '../../shared-ui/audio';
import { BigButton } from '../../shared-ui/BigButton';
import { HelpIcon, HomeIcon, SpeakerIcon } from '../../shared-ui/icons';
import { speak, stopSpeaking } from '../../shared-ui/speech';
import { ExerciseCanvas, type TileFeedback } from './ExerciseCanvas';
import { recordFeedback } from './feedbackTimer';
import type { ActivitySession, Completion, LearningActivityEngine } from './LearningActivityEngine';

interface Props {
  engine: LearningActivityEngine;
  session: ActivitySession;
  profile: SensoryProfile;
  /** Returns the sound delay in ms, or null when silent. */
  onCelebrate: () => number | null;
  onComplete: (completion: Completion) => void;
  onLeave: () => void;
}

const PAUSE_AFTER_CORRECT_MS = 1600;
/** Lets the chime finish before the voice starts. */
const VOICE_AFTER_CUE_MS = 450;

/** If a plug-in fails, only this activity closes. The rest of the app carries on. */
export function ActivityPlayer(props: Props) {
  return (
    <PluginFailureBoundary fallback={<PluginFailed onLeave={props.onLeave} />}>
      <Player {...props} />
    </PluginFailureBoundary>
  );
}

function Player({ engine, session, profile, onCelebrate, onComplete, onLeave }: Props) {
  // The seed is chosen first, so loading twice (React StrictMode does) gives the same questions.
  const [seed] = useState(() => crypto.getRandomValues(new Uint32Array(1))[0]!);
  const [view, setView] = useState<ExerciseView>(() => engine.loadActivity({ ...session, seed }));
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState<TileFeedback | null>(null);
  const [hintVisible, setHintVisible] = useState(false);
  const [locked, setLocked] = useState(false);
  const [finished, setFinished] = useState<ActivityLog | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const timers = useRef<number[]>([]);
  const answerCount = useRef(0);

  const later = (action: () => void, ms: number) => void timers.current.push(window.setTimeout(action, ms));

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    speak(view.prompt, profile);
    // A new round speaks its prompt once. Progress inside a round does not repeat it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.round, view.prompt]);

  if (failure) throw failure;

  function answer(tileId: string, touchedAt: number) {
    if (locked) return;
    let response;
    try {
      response = engine.respond(tileId);
    } catch (error) {
      setFailure(error as Error);
      return;
    }
    const { correct, completion } = response;
    const audioDelay = completion ? onCelebrate() : playCue(correct ? 'correct' : 'try-again', profile.volumeCap);
    const audioMs = audioDelay === null ? null : performance.now() - touchedAt + audioDelay;

    // Commit now instead of when React next has time, then measure when it is on the glass.
    flushSync(() => {
      setFeedback({ tileId, correct, key: ++answerCount.current });
      setMessage(response.message);
      setHintVisible(engine.isHintVisible());
      if (correct) setView(response.roundComplete ? withTilePlaced(view, tileId) : engine.getExercise());
      if (response.roundComplete) setLocked(true);
      if (completion) setFinished(completion.log);
    });
    recordFeedback(touchedAt, audioMs);

    later(() => speak(response.message, profile), VOICE_AFTER_CUE_MS);
    if (completion) {
      onComplete(completion);
    } else if (response.roundComplete) {
      later(() => {
        setView(engine.getExercise());
        setFeedback(null);
        setMessage('');
        setLocked(false);
      }, PAUSE_AFTER_CORRECT_MS);
    }
  }

  if (finished) return <RewardScreen log={finished} onDone={onLeave} />;
  return (
    <main className="child-screen player">
      <header className="child-bar">
        <BigButton icon={<HomeIcon />} onClick={onLeave}>
          Stop
        </BigButton>
        <ol className="rounds" aria-label={`Question ${view.round} of ${view.totalRounds}`}>
          {Array.from({ length: view.totalRounds }, (_, index) => (
            <li key={index} className={index + 1 < view.round ? 'round-done' : index + 1 === view.round ? 'round-now' : ''} />
          ))}
        </ol>
        <BigButton icon={<SpeakerIcon />} onClick={() => speak(view.prompt, profile)} aria-label="Say it again">
          Again
        </BigButton>
        <BigButton
          icon={<HelpIcon />}
          onClick={() => {
            engine.showHint();
            setHintVisible(true);
          }}
        >
          Help
        </BigButton>
      </header>
      <h1 className="prompt">{view.prompt}</h1>
      <ExerciseCanvas view={view} hintVisible={hintVisible} feedback={feedback} locked={locked} onAnswer={answer} />
      <p className={`message ${feedback?.correct ? 'message-right' : ''}`} role="status">
        {message}
      </p>
    </main>
  );
}

/** The engine is already on the next round, so the finished one is completed on screen here. */
function withTilePlaced(view: ExerciseView, tileId: string): ExerciseView {
  if (view.kind === 'collect') return { ...view, collectedTileIds: [...view.collectedTileIds, tileId] };
  if (view.kind === 'order') return { ...view, placedTileIds: [...view.placedTileIds, tileId] };
  return view;
}

function PluginFailed({ onLeave }: { onLeave: () => void }) {
  return (
    <main className="child-screen reward">
      <h1>Let’s pick another one</h1>
      <p>This activity is having a rest.</p>
      <BigButton tone="main" icon={<HomeIcon />} onClick={onLeave}>
        Go back
      </BigButton>
    </main>
  );
}

class PluginFailureBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
