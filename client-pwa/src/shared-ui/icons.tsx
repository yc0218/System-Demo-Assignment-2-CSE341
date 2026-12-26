import type { ReactNode } from 'react';

const icon = (content: ReactNode) =>
  function Icon({ size = 32 }: { size?: number }) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {content}
      </svg>
    );
  };

export const HomeIcon = icon(<path d="M4 16 16 5l12 11M8 13v14h16V13" />);
export const SpeakerIcon = icon(<path d="M5 12v8h5l7 6V6l-7 6zM22 11c3 3 3 7 0 10" />);
export const HelpIcon = icon(<path d="M12 23h8M13 28h6M16 4a8.5 8.5 0 0 0-5 15.3V23h10v-3.7A8.5 8.5 0 0 0 16 4z" />);
export const TickIcon = icon(<path d="m6 17 7 7L26 9" />);
export const BackIcon = icon(<path d="M19 6 9 16l10 10" />);
export const DoorIcon = icon(<path d="M13 5H6v22h7M12 16h15m-6-6 6 6-6 6" />);
export const SavedIcon = icon(<path d="M9 25a6 6 0 0 1-1-12 8 8 0 0 1 15-1 6.5 6.5 0 0 1 0 13zm3-7 3 3 5-6" />);

export function Star({ filled, size = 32 }: { filled: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={filled ? 'star star-filled' : 'star'} aria-hidden="true">
      <path d="m16 3 4 8.5 9.3 1.2-6.9 6.5 1.8 9.3L16 24l-8.2 4.5 1.8-9.3-6.9-6.5L12 11.5z" />
    </svg>
  );
}
