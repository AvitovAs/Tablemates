import type { AgentInfo } from '@shared/agents';
import type { SeatView } from '@shared/room-state';
import { useNow } from '../../ui/use-now';
import { HelperBadge } from './HelperBadge';
import { sleepReason } from './seating';
import styles from './TableSeat.module.css';

interface Props {
  agent: AgentInfo;
  seat: SeatView;
  roles: string;
  asleep: boolean;
  live: boolean;
  showHelpers: boolean;
  helpersOpen: boolean;
  onToggleHelpers: () => void;
  onTeam?: () => void;
}

const QUIET_MS = 2 * 60_000;

/** Says so when an AI has not reported anything for a while, so a slow turn does not look frozen. */
function Silence({ since }: { since: string }) {
  const quiet = useNow(true) - Date.parse(since);
  return quiet < QUIET_MS ? null : <> (nothing new for {Math.floor(quiet / 60_000)} min)</>;
}

/** What is written on the table in front of one AI. */
export function TableSeat({ agent, seat, roles, asleep, live, showHelpers, helpersOpen, onToggleHelpers, onTeam }: Props) {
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
          {onTeam && agent.lockTest !== 'testing' && (
            <button type="button" className={styles.link} onClick={onTeam}>
              Fix on the Team screen
            </button>
          )}
        </>
      ) : (
        <p className={styles.text} dir="auto" title={seat.text}>
          {seat.text}
          {live && seat.state === 'thinking' && seat.at && <Silence since={seat.at} />}
        </p>
      )}
      {showHelpers && seat.helpers.length > 0 && <HelperBadge helpers={seat.helpers} open={helpersOpen} onToggle={onToggleHelpers} />}
    </div>
  );
}
