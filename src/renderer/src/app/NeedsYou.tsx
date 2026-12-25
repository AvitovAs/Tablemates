import type { RoomState } from '@shared/room-state';
import { useWho } from './agents-context';

/** Tells a screen reader what the team needs from you, on every screen. The chat shows the same. */
export function NeedsYou({ room }: { room: RoomState }) {
  const who = useWho();
  const [approval, question] = [room.approvals.at(-1), room.questions.at(-1)];
  return (
    <p className="sr-only" role="status">
      {approval ? `Claude needs your OK: ${approval.title}` : question ? `${who(question.agentId).name} asks: ${question.text}` : ''}
    </p>
  );
}
