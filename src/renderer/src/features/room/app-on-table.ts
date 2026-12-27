import type { RoomState } from '@shared/room-state';
import { changesOf } from '../work/changes';

/** The page that a request made, or else the newest one, when it is ready to open and nothing about it failed. */
export function appOnTable(room: RoomState, requestId = room.requests.at(-1)?.id): { taskId: string; file: string } | undefined {
  const changes = requestId === undefined ? undefined : changesOf(room, requestId);
  if (!changes?.finished || !changes.page || changes.checks.some((c) => !c.passed)) return undefined;
  return changes.page;
}
