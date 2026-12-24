import { useState } from 'react';
import type { AgentInfo } from '@shared/agents';
import type { EventRecord } from '@shared/events';
import type { RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import { Button } from '../../ui/Button';
import { Panel } from '../../ui/Panel';
import { Screen } from '../../ui/Screen';
import { Replay } from './Replay';
import { RequestList } from './RequestList';

interface Props {
  records: EventRecord[];
  room: RoomState;
  agents: AgentInfo[];
  settings: Settings;
}

export function HistoryScreen({ records, room, agents, settings }: Props) {
  const [openId, setOpenId] = useState('');
  const open = room.requests.find((r) => r.id === openId);

  if (open) {
    return (
      <Screen title="Replay" action={<Button onClick={() => setOpenId('')}>Back to the list</Button>}>
        <p dir="auto">
          <strong>{open.title}</strong>
        </p>
        <Replay key={open.id} requestId={open.id} records={records} room={room} agents={agents} settings={settings} />
      </Screen>
    );
  }

  return (
    <Screen title="History">
      {room.requests.length === 0 ? (
        <Panel>
          <h2>Nothing here yet</h2>
          <p>Every request is kept, so you can watch it again later.</p>
        </Panel>
      ) : (
        <RequestList requests={[...room.requests].reverse()} onOpen={setOpenId} />
      )}
    </Screen>
  );
}
