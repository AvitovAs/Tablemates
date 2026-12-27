import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Handoff } from '@shared/events';
import { useWho } from '../../app/agents-context';
import { Dialog } from '../../ui/Dialog';
import { RichText } from '../chat/RichText';
import { usePaperPosition } from './use-paper-position';
import styles from './HandoffPaper.module.css';

interface Props {
  handoff: Handoff;
  /** False when it was already there as the room opened, so it does not slide. */
  arriving: boolean;
  /** Off the table, to make room for the finished app. What you are reading stays open. */
  cleared: boolean;
  stage: RefObject<HTMLElement | null>;
}

/** The newest handoff, as a yellow paper that slides from the giver to the taker. Give it key={handoff.id}. */
export function HandoffPaper({ handoff, arriving, cleared, stage }: Props) {
  const [sent, setSent] = useState(!arriving);
  const [reading, setReading] = useState(false);
  const paper = useRef<HTMLButtonElement>(null);
  const who = useWho();
  const position = usePaperPosition(stage, paper, sent ? handoff.to : handoff.from);
  const route = `From ${who(handoff.from).name} to ${who(handoff.to).name}`;

  // Start in front of the giver, then move, so the slide is seen.
  useEffect(() => {
    const timer = setTimeout(() => setSent(true), 80);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <button
        ref={paper}
        type="button"
        className={arriving ? styles.arriving : styles.paper}
        style={position && !cleared ? position : { visibility: 'hidden' }}
        title={`${route}. Open to read it.`}
        onClick={() => setReading(true)}
      >
        <svg viewBox="0 0 18 22" aria-hidden="true">
          <path className={styles.sheet} d="M1 1H12L17 6V21H1Z" />
          <path d="M5 10H13M5 15H11" />
        </svg>
        <span dir="auto">{handoff.label}</span>
        <span className="sr-only">. {route}. Open to read it.</span>
      </button>
      {reading && (
        <Dialog title={handoff.label} onClose={() => setReading(false)}>
          <p>{route}</p>
          <RichText text={handoff.content} />
        </Dialog>
      )}
    </>
  );
}
