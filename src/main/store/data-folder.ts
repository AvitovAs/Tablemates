import { existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';

export const OLD_NAME = 'AI Harness';

/** Where the app keeps its files. Until version 0.1 the app was called AI Harness, so its folder is taken over. */
export function dataFolder(appData: string, demo: boolean): string {
  if (demo) return join(appData, 'Tablemates Demo');
  const folder = join(appData, 'Tablemates');
  const old = join(appData, OLD_NAME);
  if (existsSync(folder) || !existsSync(old)) return folder;
  try {
    renameSync(old, folder);
    return folder;
  } catch {
    // The old app is still open. Its files are moved the next time.
    return old;
  }
}
