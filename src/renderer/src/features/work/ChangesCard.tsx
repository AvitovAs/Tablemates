import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import { triedLine, type Changes } from './changes';
import { TaskChanges } from './TaskChanges';
import styles from './ChangesCard.module.css';

function CommandResult({ command, passed }: { command: string; passed: boolean }) {
  const result = passed ? 'passed' : 'failed';
  return /\btest\b|pytest|unittest|vitest/.test(command) ? <span title={command}>The tests {result}</span> : <><code>{command}</code> {result}</>;
}

/** The end of a request that changed files: what changed, where it is, and an Undo for each task. */
export function ChangesCard({ changes }: { changes: Changes }) {
  const run = useRun();
  const { finished, tasks, checks, reviewed, page } = changes;
  const failed = checks.filter((c) => !c.passed);
  const bad = failed.length > 0 || !finished;
  const undone = tasks.every((t) => t.undone);
  // In one row with the only task, below the button that you came for.
  const inRow = Boolean(page) && tasks.length === 1;
  const folder = !undone && (
    <Button small tone={page ? 'soft' : 'primary'} onClick={() => run(() => window.harness.showProject())}>
      Open the folder
    </Button>
  );

  return (
    <section className={bad && !undone ? styles.badCard : styles.card}>
      <h3>
        {undone ? 'Undone' : !finished ? 'Not finished' : failed.length ? 'Something failed' : 'Ready'}
      </h3>
      {!undone && checks.length === 0 && <p>{reviewed ? 'Another AI read it, but no test ran.' : 'Nobody has checked it yet.'} Try it yourself.</p>}
      {!undone && checks.length > 0 && (
        <ul className={styles.checks}>
          {(failed.length ? failed : checks).map(({ command, page: opened, passed }) => (
            <li key={command} className={passed ? styles.passed : styles.failed}>
              {opened && command !== page?.file && <code>{command} </code>}
              {opened ? (passed ? 'Opens without errors' : 'Shows errors when it opens') : <CommandResult command={command} passed={passed} />}
            </li>
          ))}
        </ul>
      )}
      {!undone && !failed.length && checks.length > 0 && checks.every((c) => c.page) && <p>{triedLine(checks)}</p>}
      {!undone && (
        <div className={styles.buttons}>
          {page && (
            <Button tone="primary" className={styles.open} onClick={() => run(() => window.harness.openResult(page.taskId, page.file))}>
              Open it
            </Button>
          )}
          {!inRow && folder}
        </div>
      )}
      {tasks.map((task) => (
        <TaskChanges key={task.taskId} task={task} only={tasks.length === 1}>
          {inRow && folder}
        </TaskChanges>
      ))}
    </section>
  );
}
