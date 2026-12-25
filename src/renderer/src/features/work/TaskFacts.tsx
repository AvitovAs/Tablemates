import type { TaskView } from '@shared/room-state';
import { roleById } from '@shared/roles';
import { TASK_STATUS_LABELS } from '@shared/tasks';
import { useWho } from '../../app/agents-context';
import { ColorDot } from '../../ui/ColorDot';
import { formatDuration, formatTokens } from '../../ui/format';
import { useNow } from '../../ui/use-now';
import styles from './TaskFacts.module.css';

/** Who, which job, how long and how much. The short form, for a list, leaves out the job and the tokens. */
export function TaskFacts({ task, short = false }: { task: TaskView; short?: boolean }) {
  const who = useWho();
  const now = useNow(Boolean(task.startedAt) && !task.finishedAt);
  const end = task.finishedAt ? Date.parse(task.finishedAt) : now;

  const people = task.agents.map((id) => (
    <span key={id} className={styles.agent}>
      <ColorDot color={who(id).color} />
      <bdi>{who(id).name}</bdi>
    </span>
  ));
  const status = <strong>{TASK_STATUS_LABELS[task.status]}</strong>;
  const time = task.startedAt && <span>{formatDuration(end - Date.parse(task.startedAt))}</span>;

  if (short) {
    return (
      <span className={styles.line}>
        {people} {status} {time}
      </span>
    );
  }
  return (
    <span className={styles.facts}>
      <span className={styles.line}>{people}</span>
      <span className={styles.line}>
        <span>{roleById(task.role).name}</span> {status}
      </span>
      <span className={styles.line}>
        {time}
        {task.tokens > 0 && <span>{formatTokens(task.tokens)}</span>}
      </span>
    </span>
  );
}
