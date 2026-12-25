import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathInside } from './policy';

interface OwnFolders {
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

/** Makes the first free "Project 1", "Project 2" and so on in this folder. */
export function createProjectFolder(parent: string): string {
  mkdirSync(parent, { recursive: true });
  for (let number = 1; ; number++) {
    const folder = join(parent, `Project ${number}`);
    try {
      mkdirSync(folder);
      return folder;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
}
