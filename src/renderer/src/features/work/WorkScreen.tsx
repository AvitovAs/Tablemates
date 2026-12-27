import { useState } from 'react';
import type { AgentInfo } from '@shared/agents';
import type { EventRecord } from '@shared/events';
import type { RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import { useWho } from '../../app/agents-context';
import { formatDuration, formatTime } from '../../ui/format';
import { Panel } from '../../ui/Panel';
import { Screen } from '../../ui/Screen';
import { Face } from '../room/Face';
import { appOnTable } from '../room/app-on-table';
import { RequestDetail } from './RequestDetail';
import { Thumbnail } from './Thumbnail';
import styles from './WorkScreen.module.css';

interface Props {
  records: EventRecord[];
  room: RoomState;
  agents: AgentInfo[];
  settings: Settings;
}

/** Each picture opens a page out of sight, so only the newest requests get one. */
const PICTURES = 12;

const OUTCOMES = { done: 'Done', failed: 'Failed', stopped: 'Stopped' } as const;

/** Everything the team did and is doing, newest first. */
export function WorkScreen(props: Props) {
  const { room } = props;
  const [openId, setOpenId] = useState('');
  const who = useWho();
  /** Everyone who did a job in a request. */
  const team = (id: string) => [...new Set(room.tasks.filter((t) => t.requestId === id).flatMap((t) => t.agents))].slice(0, 4);
  const pageOf = (id: string, index: number) => (index < PICTURES ? appOnTable(room, id) : undefined);
  const open = room.requests.find((r) => r.id === openId);
  if (open) return <RequestDetail key={open.id} request={open} {...props} onBack={() => setOpenId('')} />;

  return (
    <Screen title="Work">
      {room.requests.length === 0 && (
        <Panel>
          <h2>Nothing here yet</h2>
          <p>Each request you send is kept here, with its steps and what it changed.</p>
        </Panel>
      )}
      <ul className={styles.list}>
        {[...room.requests].reverse().map((request, index) => {
          const page = pageOf(request.id, index);
          return (
            <li key={request.id}>
              <button type="button" className={styles.row} onClick={() => setOpenId(request.id)}>
                {page && <Thumbnail page={page} />}
                <span className={styles.team}>
                  {team(request.id).map((id) => (
                    <Face key={id} who={who(id)} />
                  ))}
                </span>
                <span className={styles.title} dir="auto">
                  {request.title}
                </span>
                <span className={styles[request.outcome ?? 'running']}>{request.outcome ? OUTCOMES[request.outcome] : 'Running'}</span>
                <span className={styles.when}>
                  {formatTime(request.startedAt)}
                  {request.finishedAt && `, ${formatDuration(Date.parse(request.finishedAt) - Date.parse(request.startedAt))}`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}
