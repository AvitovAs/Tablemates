import { Fragment } from 'react';
import type { ChatMessage } from '@shared/events';
import type { RoomState } from '@shared/room-state';
import { Button } from '../../ui/Button';
import { ChangesCard } from '../work/ChangesCard';
import { changesOf } from '../work/changes';
import { FirstLook } from '../work/FirstLook';
import { Message } from './Message';
import styles from './MessageList.module.css';

interface Props {
  room: RoomState;
  projectDir: string | null;
  /** Puts the message of a failed or stopped request back in the box. */
  onRetry: (text: string) => void;
  hidden: (message: ChatMessage) => boolean;
}

/**
 * The list is laid out from the bottom up (see the CSS), so the browser itself keeps the newest
 * message in view, and leaves you where you are once you scroll up to read.
 */
export function MessageList({ room, projectDir, onRetry, hidden }: Props) {
  const messages = room.messages.filter((m) => !hidden(m));
  const newest = room.requests.at(-1);
  const asked = room.messages.find((m) => m.requestId === newest?.id && m.from === 'you')?.text;
  const canRetry = asked && (newest?.outcome === 'failed' || newest?.outcome === 'stopped');
  const last = new Map(messages.map((m) => [m.requestId, m.id]));

  return (
    <div className={styles.list} role="log" aria-label="Messages" tabIndex={0}>
      <div className={styles.items}>
        {messages.length === 0 && !projectDir && <p className={styles.empty}>First choose where the team puts its work.</p>}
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
