import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import styles from './StartPanel.module.css';

/** The first thing you see, before there is a project folder. */
export function StartPanel() {
  const run = useRun();
  return (
    <div className={styles.panel}>
      <h1>Where should the team put its work?</h1>
      <div className={styles.buttons}>
        <Button id="choose-folder" tone="waiting" onClick={() => run(() => window.harness.createProject())}>
          Make a new folder for me
        </Button>
        <Button onClick={() => run(() => window.harness.chooseProject())}>Use a folder I have</Button>
      </div>
      <p>
        Only Claude can change files on your PC. The other AIs first take a short safety test that proves it, which uses a little of
        their plans.
      </p>
    </div>
  );
}
