import type { ButtonHTMLAttributes } from 'react';
import type { ScreenId } from './screens';
import styles from './NavButton.module.css';

const ICONS: Record<ScreenId | 'chat', string> = {
  room: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  tasks: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
  team: 'M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-4 2.5-7 6-7s6 3 6 7zm13 0c0-2.5-.7-4.6-2-6 .9-.7 1.9-1 3-1 3.3 0 6 2.6 6 7z',
  approvals: 'M12 2l8 3v6c0 5.5-3.500 9.500-8 11-4.500-1.500-8-5.500-8-11V5zm-1.200 13.500l5.700-5.700-1.800-1.800-3.900 3.900-1.700-1.700-1.800 1.800z',
  history: 'M12 3a9 9 0 1 1-8.500 6H6a6.500 6.500 0 1 0 1.700-3L10 8.300H3V1.500L6 4.400A9 9 0 0 1 12 3zm-1 4h2.200v4.600l3.300 2-1.100 1.800L11 12.800z',
  chat: 'M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z',
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { icon: ScreenId | 'chat'; name: string; badge?: number };

export function NavButton({ icon, name, badge = 0, ...rest }: Props) {
  return (
    <button type="button" className={styles.button} {...rest}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={ICONS[icon]} />
      </svg>
      {name}
      {badge > 0 && (
        <span className={styles.badge}>
          {badge}
          <span className="sr-only"> waiting for you</span>
        </span>
      )}
    </button>
  );
}
