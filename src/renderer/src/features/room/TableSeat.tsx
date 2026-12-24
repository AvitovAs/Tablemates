import type { AgentInfo } from '@shared/agents';
import type { SeatView } from '@shared/room-state';
import { HelperBadge } from './HelperBadge';
import { sleepReason } from './seating';
import styles from './TableSeat.module.css';

interface Props {
  agent: AgentInfo;
  seat: SeatView;
  roles: string;
  asleep: boolean;
  helpersOpen: boolean;
  onToggleHelpers: () => void;
  onTeam?: () => void;
}

/** What is written on the table in front of one AI. */
export function TableSeat({ agent, seat, roles, asleep, helpersOpen, onToggleHelpers, onTeam }: Props) {
  return (
    <div className={styles.seat}>
      <h2 className={styles.name} dir="auto">
        {agent.profile.name}
      </h2>
      <p className={styles.roles}>{roles}</p>
      {asleep ? (
        <>
          <p className={styles.reason} title={sleepReason(agent)}>
            {sleepReason(agent)}
          </p>
          {onTeam && (
            <button type="button" className={styles.link} onClick={onTeam}>
              Fix on the Team screen
            </button>
          )}
        </>
      ) : (
        <p className={styles.text} dir="auto" title={seat.text} aria-live="polite">
          {seat.text}
        </p>
      )}
      {seat.helpers.length > 0 && <HelperBadge helpers={seat.helpers} open={helpersOpen} onToggle={onToggleHelpers} />}
    </div>
  );
}
