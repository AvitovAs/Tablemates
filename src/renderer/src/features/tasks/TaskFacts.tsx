import type { TaskView } from '@shared/room-state';
import { roleById } from '@shared/roles';
import { MODES, TASK_STATUS_LABELS } from '@shared/tasks';
import { useWho } from '../../app/agents-context';
import { ColorDot } from '../../ui/ColorDot';
import { formatCost, formatDuration, formatTokens } from '../../ui/format';
import { useNow } from '../../ui/use-now';
import styles from './TaskFacts.module.css';

/** Who, which job, how long and how much. Used on the card and in its details. */
export function TaskFacts({ task }: { task: TaskView }) {
  const who = useWho();
  const now = useNow(Boolean(task.startedAt) && !task.finishedAt);
  const end = task.finishedAt ? Date.parse(task.finishedAt) : now;

  return (
    <span className={styles.facts}>
      <span className={styles.line}>
        {task.agents.map((id) => (
          <span key={id} className={styles.agent}>
            <ColorDot color={who(id).color} />
            <bdi>{who(id).name}</bdi>
          </span>
        ))}
      </span>
      <span className={styles.line}>
        <span>{roleById(task.role).name}</span>
        <span>{MODES.find((m) => m.id === task.mode)?.name}</span>
        <strong>{TASK_STATUS_LABELS[task.status]}</strong>
      </span>
      <span className={styles.line}>
        {task.startedAt && <span>{formatDuration(end - Date.parse(task.startedAt))}</span>}
        {task.tokens > 0 && <span>{formatTokens(task.tokens)}</span>}
        {task.costUsd > 0 && <span>{formatCost(task.costUsd)}</span>}
      </span>
    </span>
  );
}
