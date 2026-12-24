import { EXECUTOR_AGENT } from '@shared/agents';
import type { Question } from '@shared/events';
import { useWho } from '../../app/agents-context';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import styles from './RoomFooter.module.css';

interface Props {
  question?: Question;
  needsOk: boolean;
  running: boolean;
  onApprovals: () => void;
  onAnswer: () => void;
  onAddAgent: () => void;
}

/** Your own seat, the Stop button and the empty chair. */
export function RoomFooter({ question, needsOk, running, onApprovals, onAnswer, onAddAgent }: Props) {
  const who = useWho();
  const run = useRun();

  return (
    <div className={styles.footer}>
      <div aria-live="polite">
        {needsOk ? (
          <Button tone="waiting" className={styles.you} onClick={onApprovals}>
            You: {who(EXECUTOR_AGENT).name} needs your OK
          </Button>
        ) : question ? (
          <Button tone="waiting" className={styles.you} onClick={onAnswer}>
            You: {who(question.agentId).name} needs an answer
          </Button>
        ) : (
          <p className={styles.quiet}>You: nothing needs you</p>
        )}
      </div>
      {running && (
        <Button tone="soft" onClick={() => run(() => window.harness.stop())}>
          Stop
        </Button>
      )}
      <button type="button" className={styles.chair} onClick={onAddAgent}>
        Empty chair for the next AI
      </button>
    </div>
  );
}
