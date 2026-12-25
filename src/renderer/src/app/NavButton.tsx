import type { ButtonHTMLAttributes } from 'react';
import type { ScreenId } from './screens';
import styles from './NavButton.module.css';

const ICONS: Record<ScreenId | 'chat', string> = {
  room: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  work: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
  team: 'M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-4 2.5-7 6-7s6 3 6 7zm13 0c0-2.5-.7-4.6-2-6 .9-.7 1.9-1 3-1 3.3 0 6 2.6 6 7z',
  settings: 'M10.300 2h3.400l.500 2.700 1.800.800 2.300-1.600 2.400 2.400-1.600 2.300.800 1.800 2.600.500v3.400l-2.700.500-.700 1.800 1.600 2.300-2.400 2.400-2.300-1.600-1.800.800-.500 2.500h-3.400l-.500-2.700-1.800-.700-2.300 1.600-2.400-2.400 1.600-2.300-.800-1.800L1.500 14v-3.400l2.700-.500.700-1.800-1.600-2.300 2.400-2.400 2.300 1.600 1.800-.800zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z',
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
