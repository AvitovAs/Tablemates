import { useState } from 'react';
import type { AgentInfo } from '@shared/agents';
import type { EventRecord } from '@shared/events';
import type { RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import { formatDuration, formatTime } from '../../ui/format';
import { Panel } from '../../ui/Panel';
import { Screen } from '../../ui/Screen';
import { RequestDetail } from './RequestDetail';
import styles from './WorkScreen.module.css';

interface Props {
  records: EventRecord[];
  room: RoomState;
  agents: AgentInfo[];
  settings: Settings;
}

const OUTCOMES = { done: 'Done', failed: 'Failed', stopped: 'Stopped' } as const;

/** Everything the team did and is doing, newest first. */
export function WorkScreen(props: Props) {
  const { room } = props;
  const [openId, setOpenId] = useState('');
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
        {[...room.requests].reverse().map((request) => (
          <li key={request.id}>
            <button type="button" className={styles.row} onClick={() => setOpenId(request.id)}>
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
        ))}
      </ul>
    </Screen>
  );
}
