import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import styles from './StartPanel.module.css';

/** The first thing you see, before a project folder is chosen. */
export function StartPanel() {
  const run = useRun();
  return (
    <div className={styles.panel}>
      <h1>Welcome to the conference room</h1>
      <p>Choose a project folder, then tell the team what to build. Only Claude can change files on your PC.</p>
      <Button tone="waiting" onClick={() => run(() => window.harness.chooseProject())}>
        Choose folder
      </Button>
    </div>
  );
}
