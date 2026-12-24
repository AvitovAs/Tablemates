import { dirname, resolve } from 'node:path';
import { pathInside } from './policy';

export interface OwnFolders {
  home: string;
  /** Where this app keeps its settings, history and undo copies. */
  data: string;
}

/**
 * Says why a folder cannot be the project, or returns undefined when it can. Claude may change anything
 * inside the project without asking, so it must not hold the whole PC, the user's settings or the app's own.
 */
export function whyNotProject(folder: string, { home, data }: OwnFolders): string | undefined {
  const full = resolve(folder);
  const holds = (other: string) => pathInside(full, other) !== null;
  if (dirname(full) === full) return 'A whole drive cannot be the project. Choose one folder in it.';
  if (holds(home)) return 'Your home folder cannot be the project, because it holds your settings and passwords. Choose one folder in it.';
  if (holds(data) || pathInside(data, full) !== null) return 'That folder belongs to Tablemates itself. Choose another one.';
  return undefined;
}
