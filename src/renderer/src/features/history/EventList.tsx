import { useEffect, useRef } from 'react';
import type { EventRecord } from '@shared/events';
import type { RoomState } from '@shared/room-state';
import { useWho } from '../../app/agents-context';
import { describeEvent } from './describe-event';
import styles from './EventList.module.css';

interface Props {
  records: EventRecord[];
  room: RoomState;
  step: number;
  onJump: (step: number) => void;
}

/** What happened, in words. The current moment is marked; click any line to go there. */
export function EventList({ records, room, step, onJump }: Props) {
  const who = useWho();
  const list = useRef<HTMLOListElement>(null);

  // Scrolls the list only, never the page around it.
  useEffect(() => {
    const box = list.current!;
    const current = box.children[step - 1] as HTMLElement | undefined;
    if (current) box.scrollTop = current.offsetTop - box.clientHeight / 2;
  }, [step]);

  return (
    <ol ref={list} className={styles.list}>
      {records.map((record, i) => (
        <li key={record.seq}>
          <button type="button" aria-current={i + 1 === step ? 'step' : undefined} onClick={() => onJump(i + 1)}>
            <time>{new Date(record.at).toLocaleTimeString('en-GB')}</time>
            <span dir="auto">{describeEvent(record.event, who, room)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
