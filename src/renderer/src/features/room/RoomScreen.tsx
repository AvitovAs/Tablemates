import type { AgentInfo } from '@shared/agents';
import type { RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import { lastChecks } from '../work/changes';
import { Room } from './Room';
import { RoomFooter } from './RoomFooter';
import { StartPanel } from './StartPanel';
import styles from './RoomScreen.module.css';

interface Props {
  room: RoomState;
  agents: AgentInfo[];
  settings: Settings;
  /** On a narrow window. The room then has its own buttons to answer and to stop. */
  chatHidden: boolean;
  running: boolean;
  onAnswer: () => void;
  onTeam: () => void;
}

/** Nothing after a stop: that was your own doing. */
function howItEnded(room: RoomState): 'good' | 'bad' | undefined {
  const request = room.requests.at(-1);
  if (!request?.outcome || request.outcome === 'stopped') return undefined;
  const checks = lastChecks(room.tasks.filter((t) => t.requestId === request.id));
  return request.outcome === 'done' && checks.every((c) => c.passed) ? 'good' : 'bad';
}

export function RoomScreen({ room, agents, settings, chatHidden, running, onAnswer, onTeam }: Props) {
  return (
    <div className={styles.scroll}>
      <Room
        room={room}
        agents={agents}
        settings={settings}
        live
        onTeam={onTeam}
        wall={settings.projectDir ? undefined : <StartPanel />}
      />
      {chatHidden && <RoomFooter question={room.questions[0]} needsOk={room.approvals.length > 0} canStop={running} ended={howItEnded(room)} onAnswer={onAnswer} />}
    </div>
  );
}
