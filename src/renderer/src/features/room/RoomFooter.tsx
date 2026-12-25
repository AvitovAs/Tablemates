import { EXECUTOR_AGENT } from '@shared/agents';
import type { Question } from '@shared/events';
import { useWho } from '../../app/agents-context';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import styles from './RoomFooter.module.css';

interface Props {
  question?: Question;
  needsOk: boolean;
  canStop: boolean;
  /** How the newest request ended, when the result is in the chat. */
  ended?: 'good' | 'bad';
  onAnswer: () => void;
}

/** Empty, until the team needs something from you. */
export function RoomFooter({ question, needsOk, canStop, ended, onAnswer }: Props) {
  const who = useWho();
  const run = useRun();
  const waiting = needsOk
    ? `${who(EXECUTOR_AGENT).name} needs your OK`
    : question && `${who(question.agentId).name} needs an answer`;

  return (
    <div className={styles.footer}>
      {waiting && (
        <Button tone="waiting" className={styles.you} onClick={onAnswer}>
          {waiting}
        </Button>
      )}
      {ended && !waiting && (
        <Button tone="primary" className={styles.you} onClick={onAnswer}>
          {ended === 'good' ? 'It is ready. See the result' : 'Something went wrong. See what'}
        </Button>
      )}
      {canStop && (
        <Button className={styles.you} onClick={() => run(() => window.harness.stop())}>
          Stop
        </Button>
      )}
    </div>
  );
}
