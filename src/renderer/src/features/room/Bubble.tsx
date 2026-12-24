import type { AgentState } from '@shared/events';
import { StatusSign } from '../../ui/StatusSign';
import styles from './Bubble.module.css';

/** The speech bubble above a character. An idle AI has none. */
export function Bubble({ state }: { state: AgentState }) {
  return (
    <div className={styles.space} aria-live="polite">
      {state !== 'idle' && (
        <div className={styles.bubble}>
          <StatusSign state={state} big />
        </div>
      )}
    </div>
  );
}
