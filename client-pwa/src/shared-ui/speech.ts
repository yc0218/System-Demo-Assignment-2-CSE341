import type { SensoryProfile } from '@ppdk/shared-contracts';

/** Recorded clips win over the browser voice. See voice-clips/README.md. */
const clips = new Map(
  Object.entries(import.meta.glob<string>('./voice-clips/*.{mp3,m4a,wav}', { eager: true, import: 'default', query: '?url' })).map(
    ([path, url]) => [path.split('/').pop()!.replace(/\.\w+$/, ''), url],
  ),
);
let playing: HTMLAudioElement | undefined;

export const clipName = (text: string) =>
  text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function stopSpeaking(): void {
  playing?.pause();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

export function speak(text: string, profile: SensoryProfile): void {
  stopSpeaking();
  if (!profile.speakPrompts || profile.volumeCap <= 0) return;
  const clip = clips.get(clipName(text));
  if (clip) {
    playing = new Audio(clip);
    playing.volume = profile.volumeCap;
    void playing.play().catch(() => undefined);
    return;
  }
  if (!('speechSynthesis' in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-GB';
  utterance.rate = 0.85;
  utterance.volume = profile.volumeCap;
  window.speechSynthesis.speak(utterance);
}
