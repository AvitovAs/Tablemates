import { Fragment, type ReactNode } from 'react';
import type { AgentId } from '@shared/agents';
import type { ChatMessage } from '@shared/events';
import { activeRequest, type RoomState } from '@shared/room-state';
import { Button } from '../../ui/Button';
import { ChangesCard } from '../work/ChangesCard';
import { changesOf } from '../work/changes';
import { FirstLook } from '../work/FirstLook';
import { Message } from './Message';
import { Typing } from './Typing';
import styles from './MessageList.module.css';

interface Props {
  room: RoomState;
  lead: AgentId | undefined;
  /** Puts the message of a failed or stopped request back in the box. */
  onRetry: (text: string) => void;
  hidden: (message: ChatMessage) => boolean;
  /** Shown while there are no messages. */
  start: ReactNode;
}

/**
 * The list is laid out from the bottom up (see the CSS), so the browser itself keeps the newest
 * message in view, and leaves you where you are once you scroll up to read.
 */
export function MessageList({ room, lead, onRetry, hidden, start }: Props) {
  const messages = room.messages.filter((m) => !hidden(m));
  const newest = room.requests.at(-1);
  const asked = room.messages.find((m) => m.requestId === newest?.id && m.from === 'you')?.text;
  const canRetry = asked && (newest?.outcome === 'failed' || newest?.outcome === 'stopped');
  // A question or an approval says for itself who waits for you.
  const waitsForYou = room.questions.length > 0 || room.approvals.length > 0;
  const working = Object.keys(room.seats).find((id) => room.seats[id].state === 'thinking') ?? lead;
  const last = new Map(messages.map((m) => [m.requestId, m.id]));

  return (
    <div className={styles.list} role="log" aria-label="Messages" tabIndex={0}>
      <div className={room.messages.length ? styles.items : styles.emptyItems}>
        {room.messages.length === 0 && start}
        {messages.map((message) => {
          const changes = last.get(message.requestId) === message.id && changesOf(room, message.requestId);
          return (
            <Fragment key={message.id}>
              <Message message={message} />
              {/* Once it is all undone, the message about that says enough. */}
              {changes && !changes.tasks.every((t) => t.undone) && <ChangesCard changes={changes} />}
            </Fragment>
          );
        })}
        {working && activeRequest(room) && !waitsForYou && room.messages.at(-1)?.from === 'you' && <Typing agentId={working} />}
        <FirstLook room={room} />
        {canRetry && (
          <Button small className={styles.retry} onClick={() => onRetry(asked)}>
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
