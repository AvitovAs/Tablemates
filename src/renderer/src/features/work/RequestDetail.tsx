import { useState } from 'react';
import type { AgentInfo } from '@shared/agents';
import type { EventRecord } from '@shared/events';
import type { RequestView, RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import { useWho } from '../../app/agents-context';
import { Button } from '../../ui/Button';
import { Panel } from '../../ui/Panel';
import { Screen } from '../../ui/Screen';
import { CHAT_HIDDEN, useMediaQuery } from '../../ui/use-media-query';
import { appOnTable } from '../room/app-on-table';
import { changesOf } from './changes';
import { ChangesCard } from './ChangesCard';
import { requestTokens } from './request-records';
import { Replay } from './Replay';
import { TaskDetail } from './TaskDetail';
import { TaskFacts } from './TaskFacts';
import { Thumbnail } from './Thumbnail';
import styles from './WorkScreen.module.css';

interface Props {
  request: RequestView;
  records: EventRecord[];
  room: RoomState;
  agents: AgentInfo[];
  settings: Settings;
  onBack: () => void;
}

/** One request: its steps, what it changed, and a replay of the room. */
export function RequestDetail({ request, records, room, agents, settings, onBack }: Props) {
  const who = useWho();
  const [taskId, setTaskId] = useState('');
  const [replaying, setReplaying] = useState(false);
  const tasks = room.tasks.filter((t) => t.requestId === request.id);
  const tokens = [...requestTokens(records, request.id)];
  const changes = changesOf(room, request.id);
  const page = appOnTable(room, request.id);
  const narrow = useMediaQuery(CHAT_HIDDEN);
  const task = tasks.find((t) => t.id === taskId);

  return (
    <Screen
      title={request.title}
      action={
        <div className={styles.actions}>
          {request.outcome && <Button onClick={() => setReplaying(!replaying)}>{replaying ? 'Show the steps' : 'Watch it again'}</Button>}
          <Button onClick={onBack}>Back to all work</Button>
        </div>
      }
    >
      {replaying ? (
        <Replay requestId={request.id} records={records} room={room} agents={agents} settings={settings} />
      ) : (
        <>
          {tasks.length === 0 && (
            <Panel>
              <p>{request.outcome ? 'This was answered in the chat, without any steps.' : 'The team is choosing who does what.'}</p>
            </Panel>
          )}
          {page && <Thumbnail page={page} large />}
          <ol className={styles.list}>
            {tasks.map((t) => (
              <li key={t.id}>
                <button type="button" className={styles.row} onClick={() => setTaskId(t.id)}>
                  <span className={styles.title} dir="auto">
                    {t.title}
                  </span>
                  <TaskFacts task={t} short />
                </button>
              </li>
            ))}
          </ol>
          {tokens.length > 0 && (
            <p className={styles.tokens}>Tokens used: {tokens.map(([id, count]) => `${who(id).name} ${count.toLocaleString('en-US')}`).join(', ')}</p>
          )}
          {/* The chat beside this already shows the newest result. */}
          {changes && (narrow || request.id !== room.requests.at(-1)?.id) && <ChangesCard changes={changes} />}
        </>
      )}
      {task && <TaskDetail task={task} room={room} onClose={() => setTaskId('')} />}
    </Screen>
  );
}
