import { useRef, useState, type ReactNode } from 'react';
import type { AgentId, AgentInfo } from '@shared/agents';
import type { RoomState } from '@shared/room-state';
import { FIXES_LABEL } from '@shared/events';
import type { Settings } from '@shared/settings';
import { useElementWidth } from '../../ui/use-element-width';
import { Backdrop } from './Backdrop';
import { FinishedApp } from './FinishedApp';
import { HandoffPaper } from './HandoffPaper';
import { shownSeat, tableRows } from './seating';
import { TableRow } from './TableRow';
import { WallScreen } from './WallScreen';
import { appOnTable } from './app-on-table';
import { usePagePicture } from './use-page-picture';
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

/** The conference room. The live screen and the replay in Work draw the same component. */
export function Room({ room, agents, settings, live, wall, onTeam }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  // The frame is measured, not the stage, because the stage's own width depends on the seats.
  const width = useElementWidth(frame);
  const [openHelpers, setOpenHelpers] = useState<AgentId | null>(null);

  const request = room.requests.at(-1);
  const tasks = room.tasks.filter((t) => t.requestId === request?.id);
  const latest = room.handoffs.filter((h) => h.requestId === request?.id).at(-1);
  // An AI that hands work to itself passes no paper.
  const handoff = latest?.from === latest?.to ? undefined : latest;
  // Work sent back by a check that ended well: each round of fixes was a real find.
  const caught = room.handoffs.filter((h) => h.requestId === request?.id && h.label === FIXES_LABEL).length;
  // A handoff from before this screen was opened lies still. Only a new one slides in.
  const [shownFirst] = useState(handoff?.id);
  const waiting = agents.find((a) => shownSeat(room, a.profile.id).state === 'waiting');
  const app = live ? appOnTable(room) : undefined;
  const picture = usePagePicture(app, room.checkpoints.filter((c) => c.undone).length);
  const { columns, rows } = tableRows(agents, width, settings.roles.lead.agents[0]);

  return (
    <div className={styles.room}>
      <Backdrop />
      <div ref={frame} className={styles.frame}>
      {wall ?? <WallScreen request={request} tasks={tasks} caught={caught} live={live} waitsFor={waiting?.profile.name} picture={rows.length === 1 ? picture : ''} />}
      <div ref={stage} className={styles.stage} style={{ maxWidth: `calc(var(--character-size) * ${columns * 1.7})` }}>
        {rows.map((row) => (
          <TableRow
            key={row[0].profile.id}
            agents={row}
            columns={columns}
            finished={Boolean(app)}
            room={room}
            roles={settings.roles}
            live={live}
            openHelpers={openHelpers}
            onToggleHelpers={(id) => setOpenHelpers(openHelpers === id ? null : id)}
            onTeam={onTeam}
          />
        ))}
        {handoff && <HandoffPaper key={handoff.id} handoff={handoff} cleared={Boolean(app)} arriving={handoff.id !== shownFirst} stage={stage} />}
        {app && <FinishedApp key={app.taskId} {...app} />}
      </div>
      </div>
    </div>
  );
}
