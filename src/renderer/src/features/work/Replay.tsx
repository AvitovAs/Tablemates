import { useMemo } from 'react';
import type { AgentInfo } from '@shared/agents';
import type { EventRecord } from '@shared/events';
import { buildRoom, type RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import { Panel } from '../../ui/Panel';
import { Room } from '../room/Room';
import { EventList } from './EventList';
import { ReplayControls } from './ReplayControls';
import { requestRange } from './request-records';
import { useReplay } from './use-replay';
import styles from './Replay.module.css';

interface Props {
  requestId: string;
  records: EventRecord[];
  /** The live state, used only to look up task names. */
  room: RoomState;
  agents: AgentInfo[];
  settings: Settings;
}

/** Shows the room as it was, step by step. Nothing here can change anything. */
export function Replay({ requestId, records, room, agents, settings }: Props) {
  const { start, end } = requestRange(records, requestId);
  const mine = records.slice(start, end);
  const replay = useReplay(mine.length);
  const then = useMemo(() => buildRoom(records.slice(0, start + replay.step)), [records, start, replay.step]);

  return (
    <>
      <Panel>
        <ReplayControls replay={replay} length={mine.length} />
      </Panel>
      <div className={styles.room}>
        <Room room={then} agents={agents} settings={settings} live={false} />
      </div>
      <Panel>
        <h2>What happened</h2>
        <EventList records={mine} room={room} step={replay.step} onJump={replay.jump} />
      </Panel>
    </>
  );
}
