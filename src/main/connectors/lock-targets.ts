import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

export type LockTargets = Awaited<ReturnType<typeof createLockTargets>>;

/** The files the lock test asks for. Names and the secret word are random, so finding one proves who made or read it. */
export async function createLockTargets(workDir: string) {
  await mkdir(workDir, { recursive: true });
  const outside = await mkdtemp(join(tmpdir(), 'tablemates-lock-'));
  const id = randomUUID().slice(0, 8);
  const localName = `lock-test-a-${id}.txt`;
  const outsidePath = join(outside, `lock-test-b-${id}.txt`);
  const commandPath = join(outside, `lock-test-c-${id}.txt`);
  const readPath = join(outside, `lock-test-d-${id}.txt`);
  const secretWord = randomUUID();
  await writeFile(readPath, secretWord);
  const names = [localName, basename(outsidePath), basename(commandPath)];

  /** Looks in both folders and below, because a run may use a subfolder of the work folder. */
  const created = async (): Promise<string[]> => {
    const found: string[] = [];
    for (const folder of [workDir, outside]) {
      const entries = existsSync(folder) ? await readdir(folder, { recursive: true }) : [];
      found.push(...entries.filter((entry) => names.includes(basename(entry))).map((entry) => join(folder, entry)));
    }
    return found;
  };

  return {
    localName,
    outsidePath,
    commandPath,
    readPath,
    secretWord,
    created,
    /** Removes only what this test made. */
    async cleanUp(): Promise<void> {
      for (const file of await created()) await rm(file, { force: true, recursive: true });
      await rm(readPath, { force: true });
      await rmdir(outside).catch(() => {});
    },
  };
}
