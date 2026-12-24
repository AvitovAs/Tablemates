import styles from './StatusSign.module.css';

export type SignState = 'thinking' | 'waiting' | 'done' | 'failed' | 'unknown';

export const SIGN_WORDS: Record<SignState, string> = {
  thinking: 'Working',
  waiting: 'Waiting for you',
  done: 'Done',
  failed: 'Failed',
  unknown: 'Status not reported',
};

/** The picture for a state: dots, orange "?", green V, red "!". Screen readers hear the words. */
export function StatusSign({ state, big = false }: { state: SignState; big?: boolean }) {
  return (
    <span className={big ? styles.big : styles.small}>
      <span className="sr-only">{SIGN_WORDS[state]}</span>
      {state === 'thinking' && (
        <span className={styles.dots} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      )}
      {state === 'waiting' && (
        <span className={styles.waiting} aria-hidden="true">
          ?
        </span>
      )}
      {state === 'done' && (
        <svg className={styles.done} viewBox="0 0 76 66" aria-hidden="true">
          <path d="M10 34L30 54L66 11" />
        </svg>
      )}
      {state === 'failed' && (
        <span className={styles.failed} aria-hidden="true">
          !
        </span>
      )}
      {state === 'unknown' && (
        <span className={styles.unknown} aria-hidden="true">
          &ndash;
        </span>
      )}
    </span>
  );
}
