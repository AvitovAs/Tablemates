import { useLayoutEffect, useRef } from 'react';
import type { AgentId } from '@shared/agents';
import type { RoomState } from '@shared/room-state';
import { useWho } from '../../app/agents-context';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import { focusMessage } from '../chat/focus-message';
import { firstLook } from './changes';
import styles from './ChangesCard.module.css';

/** Lets you open a finished page while another AI still checks it. */
export function FirstLook({ room }: { room: RoomState }) {
  const look = firstLook(room);
  return look && <LookCard {...look} />;
}

function LookCard({ taskId, file, checkedBy }: { taskId: string; file: string; checkedBy: AgentId }) {
  const who = useWho();
  const run = useRun();
  const card = useRef<HTMLElement>(null);

  // The card goes away by itself, so a cursor on its button needs a new place.
  useLayoutEffect(() => {
    const shown = card.current;
    return () => {
      if (shown?.contains(document.activeElement)) focusMessage();
    };
  }, []);

  return (
    <section ref={card} className={styles.card}>
      <h3>You can look already</h3>
      <p>{who(checkedBy).name} is still checking it.</p>
      <div className={styles.buttons}>
        <Button tone="primary" className={styles.open} onClick={() => run(() => window.harness.openResult(taskId, file))}>
          Open it
        </Button>
      </div>
    </section>
  );
}
