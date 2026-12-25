import { powerSaveBlocker } from 'electron';
import type { RoomState } from '@shared/room-state';

/** Stops the PC from going to sleep while an AI works. Waiting for the user is no reason to stay awake. */
export function createKeepAwake(): (room: RoomState) => void {
  let blocker: number | undefined;
  return (room) => {
    const busy = Object.values(room.seats).some((seat) => seat.state === 'thinking');
    if (busy) blocker ??= powerSaveBlocker.start('prevent-app-suspension');
    else if (blocker !== undefined) {
      powerSaveBlocker.stop(blocker);
      blocker = undefined;
    }
  };
}
