import type { AgentState } from '@shared/events';
import { StatusSign } from '../../ui/StatusSign';
import styles from './Bubble.module.css';

/** The speech bubble above a character. An idle AI has none. */
export function Bubble({ state }: { state: AgentState }) {
  return (
    <div className={styles.space}>
      {/* Done is a small badge at the shoulder: the big bubble is for who is busy or needs you. */}
      {state === 'done' && (
        <div className={styles.badge}>
          <StatusSign state="done" />
        </div>
      )}
      {state !== 'idle' && state !== 'done' && (
        <div className={styles.bubble}>
          <StatusSign state={state} big />
        </div>
      )}
    </div>
  );
}
