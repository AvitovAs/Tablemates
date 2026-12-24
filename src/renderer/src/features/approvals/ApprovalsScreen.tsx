import type { RoomState } from '@shared/room-state';
import { Panel } from '../../ui/Panel';
import { Screen } from '../../ui/Screen';
import { ApprovalCard } from './ApprovalCard';

export function ApprovalsScreen({ room }: { room: RoomState }) {
  return (
    <Screen title="Approvals">
      {room.approvals.length === 0 && (
        <Panel>
          <h2>Nothing needs your OK</h2>
          <p>When Claude wants to run a command or make a change it may not do by itself, it appears here.</p>
        </Panel>
      )}
      {room.approvals.map((approval) => (
        <Panel key={approval.id}>
          <ApprovalCard approval={approval} task={room.tasks.find((t) => t.id === approval.taskId)?.title} />
        </Panel>
      ))}
    </Screen>
  );
}
