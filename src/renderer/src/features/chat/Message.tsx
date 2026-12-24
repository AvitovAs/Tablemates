import type { ChatMessage } from '@shared/events';
import { useWho } from '../../app/agents-context';
import { ColorDot } from '../../ui/ColorDot';
import { RichText } from './RichText';
import styles from './Message.module.css';

export function Message({ message }: { message: ChatMessage }) {
  const who = useWho();
  const author = who(message.from);
  const mine = message.from === 'you';

  return (
    <article className={mine ? styles.mine : styles.theirs}>
      <h3 className={styles.author}>
        <ColorDot color={author.color} />
        <bdi>{author.name}</bdi>
      </h3>
      <div className={styles.body}>
        <RichText text={message.text} />
        {message.jobs && (
          <ul className={styles.jobs}>
            {message.jobs.map((job, i) => (
              <li key={i}>
                <ColorDot color={who(job.agentId).color} />
                <span dir="auto">
                  <strong>{who(job.agentId).name}</strong>: {job.job}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
