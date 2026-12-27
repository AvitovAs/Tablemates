import { useState } from 'react';
import type { AgentInfo } from '@shared/agents';
import type { ChatMessage, Question } from '@shared/events';
import type { RoomState } from '@shared/room-state';
import { withFirst } from '@shared/settings';
import type { SettingsEditor } from '../../app/use-settings-editor';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import { ApprovalCard } from './ApprovalCard';
import { Composer } from './Composer';
import { focusMessage } from './focus-message';
import { LeadPicker } from './LeadPicker';
import { MessageList } from './MessageList';
import { ProjectPicker } from './ProjectPicker';
import { QuestionCard } from './QuestionCard';
import { StartCard } from './StartCard';
import { useAnswering } from './use-answering';
import { useNextMessage } from './use-next-message';
import styles from './ChatPanel.module.css';

interface Props {
  room: RoomState;
  agents: AgentInfo[];
  running: boolean;
  /** What each folder was first used for. */
  projectTopics: Record<string, string>;
  editor: SettingsEditor;
  onClose?: () => void;
}

const STARTERS = ['Make a page that splits a bill', 'Make a quiz about Dana, who is always late'];

const SURPRISES = [
  'Make a memory card game with emoji',
  'Make a wheel that decides what we eat tonight',
  'Make a birthday page for a friend, with a countdown and confetti',
  'Make a page that turns my name into a colourful pattern',
  'Make a quiz about space with ten questions',
  'Make a drum machine I can play with my keyboard',
];

/** An open question has its own card, so it is not shown in the messages as well. */
function isAbout(message: ChatMessage, question: Question): boolean {
  return message.requestId === question.requestId && message.from === question.agentId && message.text === question.text;
}

export function ChatPanel({ room, agents, running, projectTopics, editor, onClose }: Props) {
  const run = useRun();
  const [refill, setRefill] = useState<{ text: string; instead?: boolean }>();
  const { roles, projectDir, recentProjects } = editor.values;
  const { target, choose, skip, keepWriting } = useAnswering(room.questions);

  /** The pressed button disappears, so the cursor goes to the message box. */
  const focusAfter = async (done: Promise<boolean>) => {
    const ok = await done;
    if (ok) focusMessage();
    return ok;
  };

  const send = (text: string) =>
    run(async () => {
      await editor.flush();
      await window.harness.send(text);
    });
  const answer = (questionId: string, text: string) => focusAfter(run(() => window.harness.answerQuestion(questionId, text)));
  const ended = room.requests.at(-1)?.outcome;
  const next = useNextMessage(projectDir ?? '', room, running, send);

  const submit = async (text: string) => {
    if (target) return answer(target.id, text);
    if (!projectDir) {
      document.getElementById('choose-folder')?.focus();
      return false;
    }
    if (!running) return send(text);
    next.hold(text);
    return true;
  };

  return (
    <section className={styles.chat} aria-label="Team chat">
      <header className={styles.header}>
        <h2 className="sr-only">Team chat</h2>
        <LeadPicker lead={roles.lead.agents[0]} agents={agents} disabled={running} onChange={(id) => editor.edit({ roles: { ...roles, lead: { ...roles.lead, agents: withFirst(roles.lead.agents, id) } } })} />
        <ProjectPicker projectDir={projectDir} recent={recentProjects} topics={projectTopics} disabled={running} />
        {onClose && (
          <Button small onClick={onClose}>
            Close
          </Button>
        )}
      </header>
      <MessageList room={room} lead={roles.lead.agents[0]} onRetry={(text) => setRefill({ text })} hidden={(m) => room.questions.some((q) => isAbout(m, q))} start={<StartCard ready={Boolean(projectDir)} ideas={STARTERS} surprises={SURPRISES} onPick={(text) => setRefill({ text, instead: true })} />} />
      <div className={styles.bottom}>
        {(room.approvals.length > 0 || room.questions.length > 0) && (
          <div className={styles.needsYou}>
            {room.approvals.map((approval) => (
              <ApprovalCard key={approval.id} approval={approval} />
            ))}
            {room.questions.map((question) => (
              <QuestionCard
                key={question.id}
                question={question}
                answering={question.id === target?.id}
                several={room.questions.length > 1 || question.id !== target?.id}
                onChoose={() => choose(question.id)}
                onSkip={() => skip(question.id)}
                onAnswer={(text) => answer(question.id, text)}
              />
            ))}
          </div>
        )}
        {next.text && (
          <div className={styles.next}>
            <p dir="auto" title={next.text}>
              <strong>Next:</strong> <bdi>{next.text}</bdi>
            </p>
            {!running && (
              <Button small tone="primary" onClick={next.sendNow}>
                Send
              </Button>
            )}
            <Button small onClick={next.drop}>
              Remove
            </Button>
          </div>
        )}
        <Composer
          project={projectDir ?? ''}
          answering={target?.id}
          refill={refill}
          names={agents.map((a) => a.profile.name)}
          placeholder={target ? 'Type your answer' : running ? 'Add something for after this' : ended === 'done' ? 'What next? Pictures work too' : 'Message the team, or @ one AI'}
          action={running && !target ? 'Send next' : 'Send'}
          onStop={running ? () => void focusAfter(run(() => window.harness.stop())) : undefined}
          onKeepWriting={keepWriting}
          onSend={submit}
        />
      </div>
    </section>
  );
}
