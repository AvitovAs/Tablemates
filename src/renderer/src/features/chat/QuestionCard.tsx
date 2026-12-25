import type { Question } from '@shared/events';
import { useWho } from '../../app/agents-context';
import { Button } from '../../ui/Button';
import styles from './QuestionCard.module.css';

interface Props {
  question: Question;
  /** True when the next message you type answers this question. */
  answering: boolean;
  /** Shows the button that chooses it, or puts it off. */
  several: boolean;
  onChoose: () => void;
  onSkip: () => void;
  onAnswer: (answer: string) => void;
}

export function QuestionCard({ question, answering, several, onChoose, onSkip, onAnswer }: Props) {
  const name = useWho()(question.agentId).name;
  return (
    <div className={answering ? styles.selected : styles.card}>
      <div className={styles.top}>
        <strong>{answering ? `Answering ${name}` : `${name} asks`}</strong>
        {several && (
          <Button small onClick={answering ? onSkip : onChoose}>
            {answering ? 'Not now' : 'Answer this one'}
          </Button>
        )}
      </div>
      <p dir="auto">{question.text}</p>
      {question.options.length > 0 && (
        <div className={styles.options}>
          {question.options.map((option) => (
            <Button key={option} tone="waiting" className={styles.option} onClick={() => onAnswer(option)}>
              <span dir="auto">{option}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
