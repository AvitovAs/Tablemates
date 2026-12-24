import { useState } from 'react';
import type { RoomState } from '@shared/room-state';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import styles from './CheckpointView.module.css';

/** The files a task changed, with an Undo button that asks first. */
export function CheckpointView({ checkpoint }: { checkpoint: RoomState['checkpoints'][number] }) {
  const run = useRun();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const count = checkpoint.files.length;
  const files = count === 1 ? '1 file' : `${count} files`;

  const undo = async () => {
    setBusy(true);
    await run(() => window.harness.undo(checkpoint.id));
    setBusy(false);
    setAsking(false);
  };

  return (
    <section className={styles.checkpoint}>
      <h3>Changed {files}</h3>
      <ul>
        {checkpoint.files.map((file) => (
          <li key={file}>
            <code>{file}</code>
          </li>
        ))}
      </ul>
      {checkpoint.undone ? (
        <p role="status">
          <strong>Undone.</strong> The files are as they were before this task.
        </p>
      ) : asking ? (
        <div className={styles.confirm}>
          <p>Put {files} back the way {count === 1 ? 'it was' : 'they were'} before this task? This includes anything you
            changed in {count === 1 ? 'it' : 'them'} yourself while the task was running.</p>
          <Button tone="danger" disabled={busy} onClick={undo}>
            Yes, undo
          </Button>
          <Button onClick={() => setAsking(false)}>Keep the changes</Button>
        </div>
      ) : (
        count > 0 && (
          <div>
            <Button onClick={() => setAsking(true)}>Undo these changes</Button>
          </div>
        )
      )}
    </section>
  );
}
