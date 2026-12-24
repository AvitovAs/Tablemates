import type { RequestView, TaskView } from '@shared/room-state';
import styles from './WallScreen.module.css';

const OUTCOMES = { done: 'Finished', failed: 'This request failed', stopped: 'Stopped' } as const;

/** The dark screen on the wall: what is being worked on and how far it is. */
export function WallScreen({ request, tasks }: { request?: RequestView; tasks: TaskView[] }) {
  const done = tasks.filter((t) => t.status === 'done').length;
  const percent = tasks.length ? (100 * done) / tasks.length : 0;
  const steps = tasks.length ? `${done} of ${tasks.length} steps finished` : 'No steps yet';

  return (
    <div className={styles.screen}>
      <h1 className={styles.title} dir="auto" title={request?.title}>
        {request?.title ?? 'Ready when you are'}
      </h1>
      <div className={styles.track} aria-hidden="true">
        <div className={styles.fill} style={{ width: `${percent}%` }} />
      </div>
      <p className={styles.progress} aria-live="polite">
        {!request
          ? 'Write what you want done in the team chat'
          : request.outcome
            ? `${OUTCOMES[request.outcome]}. ${tasks.length ? steps : ''}`
            : steps}
      </p>
    </div>
  );
}
