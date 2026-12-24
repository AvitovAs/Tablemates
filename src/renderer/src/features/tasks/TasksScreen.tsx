import { useState } from 'react';
import type { RoomState } from '@shared/room-state';
import { Panel } from '../../ui/Panel';
import { Screen } from '../../ui/Screen';
import { COLUMNS } from './columns';
import { TaskCard } from './TaskCard';
import { TaskDetail } from './TaskDetail';
import styles from './TasksScreen.module.css';

export function TasksScreen({ room }: { room: RoomState }) {
  const [openId, setOpenId] = useState('');
  const open = room.tasks.find((t) => t.id === openId);
  const newestFirst = [...room.tasks].reverse();

  return (
    <Screen title="Tasks">
      {room.tasks.length === 0 ? (
        <Panel>
          <h2>No tasks yet</h2>
          <p>Write a request in the team chat. The jobs it is split into appear here.</p>
        </Panel>
      ) : (
        <div className={styles.board}>
          {COLUMNS.map((column) => {
            const tasks = newestFirst.filter((t) => column.statuses.includes(t.status));
            return (
              <section key={column.name} className={styles.column}>
                <h2>
                  {column.name} <span>{tasks.length}</span>
                </h2>
                {tasks.map((task) => (
                  <TaskCard key={task.id} task={task} onOpen={() => setOpenId(task.id)} />
                ))}
              </section>
            );
          })}
        </div>
      )}
      {open && <TaskDetail task={open} room={room} onClose={() => setOpenId('')} />}
    </Screen>
  );
}
