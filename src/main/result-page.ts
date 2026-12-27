import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { RoomState } from '@shared/room-state';
import { isWebPage } from '@shared/web-page';
import { pathInside } from './gate/policy';

/** The project of a web page that a task made. The window can name no other file, so nothing else can be opened through it. */
export function resultFolder({ checkpoints, requests }: RoomState, taskId: string, file: string): string {
  const made = checkpoints.find((c) => c.taskId === taskId && c.files.includes(file));
  const folder = requests.find((r) => r.id === made?.requestId)?.projectDir;
  if (!folder || !isWebPage(file) || pathInside(folder, file) === null) throw new Error('That page cannot be opened.');
  return folder;
}

/** The full path of that page. */
export function resultPage(room: RoomState, taskId: string, file: string): string {
  const path = join(resultFolder(room, taskId, file), file);
  if (!existsSync(path)) throw new Error('That page was not found. It may have been moved or deleted.');
  return path;
}
