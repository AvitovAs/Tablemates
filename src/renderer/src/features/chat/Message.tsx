import { useState } from 'react';
import type { ChatMessage } from '@shared/events';
import { useWho } from '../../app/agents-context';
import { Face } from '../room/Face';
import { parseBlocks } from './rich-text';
import { RichText } from './RichText';
import styles from './Message.module.css';

export function Message({ message }: { message: ChatMessage }) {
  const who = useWho();
  const author = who(message.from);
  const [open, setOpen] = useState(false);
  const mine = message.from === 'you';
  // Code is folded anyway, so a long message with code needs no second button.
  const whole = message.full && parseBlocks(message.full).some((b) => b.kind === 'code') ? message.full : undefined;

  return (
    <article className={mine ? styles.mine : styles.theirs}>
      <h3 className={styles.author}>
        {!mine && <Face who={author} />}
        <bdi>{author.name}</bdi>
      </h3>
      <div className={styles.body}>
        <RichText text={whole ?? ((open && message.full) || message.text)} foldCode />
        {message.full && !whole && (
          <button type="button" className={styles.more} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Show less' : 'Show all'}
          </button>
        )}
        {message.jobs && (
          <ul className={styles.jobs}>
            {message.jobs.map((job, i) => (
              <li key={i}>
                <Face who={who(job.agentId)} />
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
