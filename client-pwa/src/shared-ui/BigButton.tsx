import type { ButtonHTMLAttributes, ReactNode } from 'react';

/** Every button a child sees. Never smaller than 72 px (child.css). */
export function BigButton({ icon, children, tone = 'plain', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: ReactNode; tone?: 'plain' | 'main' }) {
  return (
    <button type="button" className={`big-button big-button-${tone}`} {...rest}>
      {icon}
      <span>{children}</span>
    </button>
  );
}
