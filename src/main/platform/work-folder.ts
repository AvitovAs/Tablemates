import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readdir, rm, rmdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

/**
 * An empty folder for one run of a locked AI. If the work folder holds anything, a new subfolder is
 * used, so that files nobody knows are never deleted and never shown to an AI.
 */
export async function prepareWorkFolder(workDir: string) {
  await mkdir(workDir, { recursive: true });
  const empty = (await readdir(workDir)).length === 0;
  const dir = empty ? workDir : await mkdtemp(join(workDir, 'run-'));
  return {
    dir,
    async release(): Promise<void> {
      // rmdir only removes an empty folder.
      if (dir !== workDir) await rmdir(dir).catch(() => {});
    },
  };
}

/** A file next to the work folder, not in it: the AI's settings and schemas do not belong in its folder. */
export async function writeSiblingFile(workDir: string, name: string, content: string) {
  const path = join(dirname(workDir), `${basename(workDir)}-${randomUUID()}-${name}`);
  await mkdir(dirname(workDir), { recursive: true });
  await writeFile(path, content, 'utf8');
  return { path, remove: () => rm(path, { force: true }) };
}
