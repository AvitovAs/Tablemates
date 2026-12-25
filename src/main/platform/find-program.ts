import { existsSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';

/** Git for Windows, also when it was installed while the app was open. */
export function gitProgram(): string | undefined {
  const folders = [process.env.ProgramFiles, process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs')];
  return findProgram('git', folders.flatMap((folder) => (folder ? [join(folder, 'Git', 'cmd')] : [])));
}

/** Finds an .exe in the PATH folders, then in the extra folders. Only .exe, because no shell is used. */
export function findProgram(name: string, extraFolders: string[] = []): string | undefined {
  const fromPath = (process.env.PATH ?? '').split(delimiter).map((folder) => folder.replace(/"/g, ''));
  return (
    [...fromPath, ...extraFolders]
      // A relative folder would let whatever sits in the current folder pose as the program.
      .filter((folder) => isAbsolute(folder))
      .map((folder) => join(folder, `${name}.exe`))
      .find((path) => existsSync(path))
  );
}
