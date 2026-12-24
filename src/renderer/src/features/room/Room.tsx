import { useRef, useState, type ReactNode } from 'react';
import type { AgentId, AgentInfo } from '@shared/agents';
import type { RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import { useElementWidth } from '../../ui/use-element-width';
import { HandoffPaper } from './HandoffPaper';
import { tableRows } from './seating';
import { TableRow } from './TableRow';
import { WallScreen } from './WallScreen';
import styles from './Room.module.css';

interface Props {
  room: RoomState;
  agents: AgentInfo[];
  settings: Settings;
  live: boolean;
  /** Shown on the wall in place of the wall screen. */
  wall?: ReactNode;
  onTeam?: () => void;
}

/** The conference room. The live screen and History draw the same component. */
export function Room({ room, agents, settings, live, wall, onTeam }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  // The frame is measured, not the stage, because the stage's own width depends on the seats.
  const width = useElementWidth(frame);
  const [openHelpers, setOpenHelpers] = useState<AgentId | null>(null);

  const request = room.requests.at(-1);
  const tasks = room.tasks.filter((t) => t.requestId === request?.id);
  const handoff = room.handoffs.filter((h) => h.requestId === request?.id).at(-1);
  const { columns, rows } = tableRows(agents, width);

  return (
    <div ref={frame} className={styles.room}>
      {wall ?? <WallScreen request={request} tasks={tasks} />}
      <div ref={stage} className={styles.stage} style={{ maxWidth: `calc(var(--character-size) * ${columns * 1.7})` }}>
        {rows.map((row) => (
          <TableRow
            key={row[0].profile.id}
            agents={row}
            columns={columns}
            room={room}
            roles={settings.roles}
            live={live}
            openHelpers={openHelpers}
            onToggleHelpers={(id) => setOpenHelpers(openHelpers === id ? null : id)}
            onTeam={onTeam}
          />
        ))}
        {handoff && <HandoffPaper key={handoff.id} handoff={handoff} stage={stage} />}
      </div>
    </div>
  );
}
