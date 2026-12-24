import type { ChatMessage } from '@shared/events';
import { Message } from './Message';
import styles from './MessageList.module.css';

/**
 * The list is laid out from the bottom up (see the CSS), so the browser itself keeps the newest
 * message in view, and leaves you where you are once you scroll up to read.
 */
export function MessageList({ messages }: { messages: ChatMessage[] }) {
  return (
    <div className={styles.list} role="log" aria-label="Messages" tabIndex={0}>
      <div className={styles.items}>
        {messages.length === 0 && <p className={styles.empty}>No messages yet. Say what you want done.</p>}
        {messages.map((message) => (
          <Message key={message.id} message={message} />
        ))}
      </div>
    </div>
  );
}
