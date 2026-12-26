/** Short cues, decoded before they are needed so they start without a delay. */
export type Cue = 'correct' | 'try-again' | 'celebrate';
const CUES: Cue[] = ['correct', 'try-again', 'celebrate'];

let context: AudioContext | undefined;
const buffers = new Map<Cue, AudioBuffer>();

export async function prepareAudio(): Promise<void> {
  if (typeof AudioContext === 'undefined' || context) return;
  context = new AudioContext({ latencyHint: 'interactive' });
  // Browsers keep sound off until the first touch.
  const unlock = () => void context?.resume();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  await Promise.all(
    CUES.map(async (cue) => {
      try {
        const response = await fetch(`/audio/${cue}.wav`);
        buffers.set(cue, await context!.decodeAudioData(await response.arrayBuffer()));
      } catch {
        // The picture feedback still works without this sound.
      }
    }),
  );
}

/** Plays no louder than the child's volume cap. Returns ms from now until sound leaves the device, or null if silent. */
export function playCue(cue: Cue, volumeCap: number): number | null {
  const buffer = buffers.get(cue);
  if (!context || !buffer || volumeCap <= 0) return null;
  const source = new AudioBufferSourceNode(context, { buffer });
  const gain = new GainNode(context, { gain: volumeCap });
  source.connect(gain).connect(context.destination);
  source.start();
  return context.baseLatency * 1000;
}
