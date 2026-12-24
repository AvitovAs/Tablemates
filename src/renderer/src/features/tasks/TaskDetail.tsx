import type { RoomState, TaskView } from '@shared/room-state';
import { useWho } from '../../app/agents-context';
import { Dialog } from '../../ui/Dialog';
import { Message } from '../chat/Message';
import { RichText } from '../chat/RichText';
import { CheckpointView } from './CheckpointView';
import { TaskFacts } from './TaskFacts';
import styles from './TaskDetail.module.css';

export function TaskDetail({ task, room, onClose }: { task: TaskView; room: RoomState; onClose: () => void }) {
  const who = useWho();
  const messages = room.messages.filter((m) => m.taskId === task.id);
  const handoffs = room.handoffs.filter((h) => h.taskId === task.id);
  const checkpoints = room.checkpoints.filter((c) => c.taskId === task.id);

  return (
    <Dialog title={task.title} onClose={onClose}>
      <TaskFacts task={task} />
      <section className={styles.section}>
        <h3>Instructions</h3>
        <RichText text={task.instructions} />
      </section>
      {checkpoints.map((checkpoint) => (
        <CheckpointView key={checkpoint.id} checkpoint={checkpoint} />
      ))}
      {handoffs.length > 0 && (
        <section className={styles.section}>
          <h3>Passed on</h3>
          {handoffs.map((h) => (
            <details key={h.id} className={styles.handoff}>
              <summary>
                <span dir="auto">{h.label}</span>: from {who(h.from).name} to {who(h.to).name}
              </summary>
              <RichText text={h.content} />
            </details>
          ))}
        </section>
      )}
      {messages.length > 0 && (
        <section className={styles.section}>
          <h3>Messages</h3>
          {messages.map((message) => (
            <Message key={message.id} message={message} />
          ))}
        </section>
      )}
    </Dialog>
  );
}
