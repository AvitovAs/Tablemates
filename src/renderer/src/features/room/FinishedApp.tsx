import { useRun } from '../../ui/Toasts';
import styles from './FinishedApp.module.css';

/** What the team made, lying on the table. Opens it, like the button in the chat. */
export function FinishedApp({ taskId, file }: { taskId: string; file: string }) {
  const run = useRun();
  return (
    <button type="button" className={styles.app} onClick={() => run(() => window.harness.openResult(taskId, file))}>
      <span className={styles.bar} aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className={styles.page}>
        <svg viewBox="0 0 76 66" aria-hidden="true">
          <path d="M10 34L30 54L66 11" />
        </svg>
        Open it
      </span>
    </button>
  );
}
