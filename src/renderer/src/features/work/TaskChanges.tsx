import { type ReactNode, useState } from 'react';
import { Button } from '../../ui/Button';
import { countFiles } from '../../ui/format';
import { useRun } from '../../ui/Toasts';
import { focusMessage } from '../chat/focus-message';
import { ChangedFiles } from './ChangedFiles';
import type { TaskFiles } from './changes';
import styles from './ChangesCard.module.css';

interface Props {
  task: TaskFiles;
  only: boolean;
  /** Stands before Undo. */
  children?: ReactNode;
}

/** The files of one task, with an Undo that asks first. */
export function TaskChanges({ task, only, children }: Props) {
  const run = useRun();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const { taskId, title, files, undone } = task;
  const [it, was] = files.length === 1 ? ['it', 'it was'] : ['them', 'they were'];

  const undo = async () => {
    setBusy(true);
    if (await run(() => window.harness.undo(taskId))) focusMessage();
    setBusy(false);
    setAsking(false);
  };

  return (
    <div className={styles.task}>
      <details>
        <summary dir="auto">
          {!only && <bdi>{title}: </bdi>}
          {countFiles(files.length)} {undone && 'put back'}
        </summary>
        <ChangedFiles taskId={taskId} files={files} />
      </details>
      {children}
      {!undone && (
        <Button small aria-expanded={asking} onClick={() => setAsking(!asking)}>
          Undo
        </Button>
      )}
      {asking && !undone && (
        <div className={styles.confirm}>
          <p>
            Put {it} back the way {was} before? This includes anything you changed in {it} yourself while the team was working.
          </p>
          <Button small tone="danger" disabled={busy} onClick={undo}>
            Yes, undo
          </Button>
        </div>
      )}
    </div>
  );
}
