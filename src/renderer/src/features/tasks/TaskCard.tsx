import type { TaskView } from '@shared/room-state';
import { TaskFacts } from './TaskFacts';
import styles from './TaskCard.module.css';

export function TaskCard({ task, onOpen }: { task: TaskView; onOpen: () => void }) {
  return (
    <button type="button" className={styles.card} onClick={onOpen}>
      <span className={styles.title} dir="auto">
        {task.title}
      </span>
      <TaskFacts task={task} />
    </button>
  );
}
