import type { AgentInfo } from '@shared/agents';
import { activeRequest, type RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import { Room } from './Room';
import { RoomFooter } from './RoomFooter';
import { StartPanel } from './StartPanel';
import styles from './RoomScreen.module.css';

interface Props {
  room: RoomState;
  agents: AgentInfo[];
  settings: Settings;
  onApprovals: () => void;
  onAnswer: () => void;
  onTeam: () => void;
  onAddAgent: () => void;
}

export function RoomScreen({ room, agents, settings, onApprovals, onAnswer, onTeam, onAddAgent }: Props) {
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
      <RoomFooter
        question={room.questions[0]}
        needsOk={room.approvals.length > 0}
        running={Boolean(activeRequest(room))}
        onApprovals={onApprovals}
        onAnswer={onAnswer}
        onAddAgent={onAddAgent}
      />
    </div>
  );
}
