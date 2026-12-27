import type { Helper } from '@shared/events';
import { helperSummary } from './helper-summary';
import styles from './HelperBadge.module.css';

/** "3 helpers", with one coloured dot each. Opens the list on the table. */
export function HelperBadge({ helpers, open, onToggle }: { helpers: Helper[]; open: boolean; onToggle: () => void }) {
  const done = helpers.every((h) => h.state === 'done');
  return (
    <button type="button" className={styles.badge} aria-expanded={open} onClick={onToggle}>
      <span className={styles.dots} aria-hidden="true">
        {helpers.map((helper) => (
          <span key={helper.id} className={styles[helper.state]} />
        ))}
      </span>
      {helpers.length === 1 ? '1 helper' : `${helpers.length} helpers`} {done && 'done'}
      <span className="sr-only">: {helperSummary(helpers)}</span>
      <svg viewBox="0 0 12 8" aria-hidden="true">
        <path d="M1.5 1.5L6 6L10.5 1.5" />
      </svg>
    </button>
  );
}
