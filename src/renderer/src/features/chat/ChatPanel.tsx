import { EXECUTOR_AGENT, type AgentInfo } from '@shared/agents';
import type { RoomState } from '@shared/room-state';
import { useWho } from '../../app/agents-context';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import { ApprovalCard } from '../approvals/ApprovalCard';
import { Composer } from './Composer';
import { MessageList } from './MessageList';
import { QuestionCard } from './QuestionCard';
import { useAnswering } from './use-answering';
import styles from './ChatPanel.module.css';

interface Props {
  room: RoomState;
  agents: AgentInfo[];
  running: boolean;
  onClose?: () => void;
}

export function ChatPanel({ room, agents, running, onClose }: Props) {
  const who = useWho();
  const run = useRun();
  const { target, choose, skip } = useAnswering(room.questions);
  const example = agents.find((a) => a.profile.id !== EXECUTOR_AGENT)?.profile.name ?? 'Claude';
  const blocked =
    running && !target
      ? room.questions.length
        ? 'Choose a question to answer, or stop this request.'
        : 'One request at a time. Wait for this one to finish, or stop it.'
      : undefined;

  const answer = (questionId: string, text: string) => run(() => window.harness.answerQuestion(questionId, text));
  const send = (text: string) => (target ? answer(target.id, text) : run(() => window.harness.send(text)));

  return (
    <section className={styles.chat} aria-label="Team chat">
      <header className={styles.header}>
        <div>
          <h2>Team chat</h2>
          <p>
            {who(EXECUTOR_AGENT).name} picks who does each job. Start with @{example} to choose yourself.
          </p>
        </div>
        {onClose && (
          <Button small onClick={onClose}>
            Close
          </Button>
        )}
      </header>
      <MessageList messages={room.messages} />
      <div className={styles.bottom}>
        {(room.approvals.length > 0 || room.questions.length > 0) && (
          <div className={styles.needsYou}>
            {room.approvals.map((approval) => (
              <ApprovalCard key={approval.id} approval={approval} compact />
            ))}
            {room.questions.map((question) => (
              <QuestionCard
                key={question.id}
                question={question}
                answering={question.id === target?.id}
                onChoose={() => choose(question.id)}
                onSkip={() => skip(question.id)}
                onAnswer={(text) => answer(question.id, text)}
              />
            ))}
          </div>
        )}
        {running && (
          <div className={styles.hint}>
            <p>{blocked ?? 'Your next message is the answer.'}</p>
            <Button small tone="dark" onClick={() => run(() => window.harness.stop())}>
              Stop
            </Button>
          </div>
        )}
        <Composer
          names={agents.map((a) => a.profile.name)}
          placeholder={target ? 'Type your answer' : 'Message the team'}
          blocked={blocked}
          onSend={send}
        />
      </div>
    </section>
  );
}
