/**
 * Measures the performance scenario from Table 7.1: the time from the child's
 * touch to the frame that shows the result, and to the moment the sound starts.
 */
export interface FeedbackTiming {
  visualMs: number;
  /** Touch to audio start(), plus the output delay the browser reports. null when sound is off. */
  audioMs: number | null;
}

type Listener = () => void;
let timings: readonly FeedbackTiming[] = [];
const listeners = new Set<Listener>();

export const feedbackTimings = {
  get: () => timings,
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

/**
 * Call after the screen update is committed. requestAnimationFrame runs just
 * before the next paint, and a message posted from it runs just after.
 */
export function recordFeedback(touchedAt: number, audioMs: number | null): void {
  requestAnimationFrame(() => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      timings = [...timings, { visualMs: performance.now() - touchedAt, audioMs }];
      listeners.forEach((listener) => listener());
    };
    channel.port2.postMessage(null);
  });
}

export function percentile(values: number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ?? 0;
}

/** Lets the end-to-end test read every measurement. */
declare global {
  interface Window {
    ppdkFeedbackTimings?: () => readonly FeedbackTiming[];
  }
}
if (typeof window !== 'undefined') window.ppdkFeedbackTimings = feedbackTimings.get;
