import type { AgentId, AgentInfo } from '@shared/agents';
import { activeRequest, type RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import { Bubble } from './Bubble';
import { Character } from './Character';
import { HelperList } from './HelperList';
import { rolesHeld, shownSeat } from './seating';
import { TableSeat } from './TableSeat';
import styles from './TableRow.module.css';

interface Props {
  agents: AgentInfo[];
  columns: number;
  /** The finished app lies on the table, and everybody looks at it. */
  finished: boolean;
  room: RoomState;
  roles: Settings['roles'];
  /** False in a replay, where today's health of an AI says nothing about the past. */
  live: boolean;
  openHelpers: AgentId | null;
  onToggleHelpers: (id: AgentId) => void;
  onTeam?: () => void;
}

/** A row of characters and the piece of table in front of them. */
export function TableRow({ agents, columns, finished, room, roles, live, openHelpers, onToggleHelpers, onTeam }: Props) {
  const grid = { gridTemplateColumns: `repeat(${agents.length}, minmax(0, 1fr))` };
  // After the work, the helpers are history. They stay in the replay.
  const working = !live || Boolean(activeRequest(room));
  const seats = agents.map((agent) => {
    const seat = shownSeat(room, agent.profile.id);
    return { agent, seat, asleep: live && !agent.canWork && seat.state === 'idle' };
  });
  const busy = seats.findIndex((s) => s.seat.state === 'thinking' || s.seat.state === 'waiting');
  const glanceOf = (i: number) => (finished ? 'down' : busy < 0 || busy === i ? undefined : busy < i ? 'left' : 'right');
  const open = seats.find((s) => s.agent.profile.id === openHelpers && s.seat.helpers.length > 0 && working);

  return (
    <div className={finished ? `${styles.row} ${styles.joy}` : styles.row} style={{ width: `${(agents.length / columns) * 100}%` }}>
      <div className={styles.chairs} style={grid}>
        {seats.map(({ agent, seat, asleep }, i) => (
          <div key={agent.profile.id} className={seat.state === 'thinking' ? styles.busySpot : seat.state === 'waiting' ? styles.waitingSpot : styles.chairSpot}>
            <Bubble state={seat.state} />
            <Character profile={agent.profile} mood={asleep ? 'asleep' : seat.state} glance={glanceOf(i)} />
          </div>
        ))}
      </div>
      <div className={styles.table}>
        <div className={styles.hands} style={grid} aria-hidden="true">
          {seats.map(({ agent, asleep }) => (
            <div key={agent.profile.id} style={{ color: asleep ? 'var(--unknown)' : agent.profile.color }}>
              <span />
              <span />
            </div>
          ))}
        </div>
        <div className={styles.cells} style={grid}>
          {seats.map(({ agent, seat, asleep }) => (
            <TableSeat
              key={agent.profile.id}
              agent={agent}
              seat={seat}
              asleep={asleep}
              live={live}
              showHelpers={working}
              roles={rolesHeld(agent.profile.id, roles)}
              helpersOpen={openHelpers === agent.profile.id}
              onToggleHelpers={() => onToggleHelpers(agent.profile.id)}
              onTeam={onTeam}
            />
          ))}
        </div>
        {open && <HelperList owner={open.agent.profile.name} helpers={open.seat.helpers} />}
        <div className={styles.cells} style={grid}>
          {agents.map((agent) => (
            <div key={agent.profile.id} className={styles.paperSpot} data-paper-spot={agent.profile.id} />
          ))}
        </div>
      </div>
    </div>
  );
}
