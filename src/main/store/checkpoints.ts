import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { type Git, type PrivateRepo, privateGit } from './private-git';
import { takeSnapshot } from './snapshot';
import { changesBetween, undoChanges, type UndoTarget } from './undo';

/** Before and after pictures of a project, kept in a Git store that never touches the project's own. */
export interface CheckpointStore {
  /** False when Git is not installed. */
  available(): Promise<boolean>;
  /** Returns the id of the tree that records the folder as it is now. */
  snapshot(projectDir: string): Promise<string>;
  changes(projectDir: string, before: string, after: string): Promise<{ files: string[]; diff: string }>;
  undo(projectDir: string, target: UndoTarget): Promise<void>;
}

const MAX_DIFF = 200_000;
const TREE_ID = /^[0-9a-f]{40,64}$/;

/**
 * `findGit` gives the full path of git.exe, or undefined when Git is not installed. `excluded` holds the
 * file name patterns, such as "*.pem", that are never recorded.
 */
export function createCheckpointStore(dir: string, findGit: () => string | undefined, excluded: readonly string[]): CheckpointStore {
  const storeDir = resolve(dir);
  let queue: Promise<unknown> = Promise.resolve();

  /** One Git job at a time: two at once would fight over the index. */
  function inTurn<T>(job: () => Promise<T>): Promise<T> {
    const result = queue.then(job).catch(inPlainWords);
    queue = result.catch(() => undefined);
    return result;
  }

  /** Never a bare name: Windows would run a git.exe that sits in the project folder. */
  function gitProgram(): string | undefined {
    const path = findGit();
    return path && isAbsolute(path) ? path : undefined;
  }

  function open(projectDir: string): { git: Git; repo: PrivateRepo } {
    const workTree = resolve(projectDir);
    if (!existsSync(workTree)) throw new Error('The project folder was not found.');
    const name = createHash('sha256').update(workTree.toLowerCase()).digest('hex').slice(0, 16);
    const program = gitProgram();
    if (!program) throw new Error('Git is not installed on this PC.');
    const repo = { program, storeDir, gitDir: join(storeDir, name), workTree };
    return { git: privateGit(repo), repo };
  }

  return {
    available: async () => {
      const program = gitProgram();
      if (!program) return false;
      return new Promise((done) => execFile(program, ['--version'], { windowsHide: true }, (error) => done(!error)));
    },

    snapshot: (projectDir) =>
      inTurn(async () => {
        const { git, repo } = open(projectDir);
        return takeSnapshot(git, repo, excluded);
      }),

    changes: (projectDir, before, after) =>
      inTurn(async () => {
        checkIds(before, after);
        const { git } = open(projectDir);
        const files = (await changesBetween(git, before, after)).map((c) => c.path);
        return { files, diff: files.length ? await readDiff(git, before, after) : '' };
      }),

    undo: (projectDir, target) =>
      inTurn(async () => {
        checkIds(target.before, target.after);
        const { git, repo } = open(projectDir);
        await git(['cat-file', '-e', `${target.before}^{tree}`]).catch(() => {
          throw new Error('This change cannot be undone here. It was made while another project folder was open.');
        });
        await undoChanges(git, repo.workTree, target, await takeSnapshot(git, repo, excluded));
      }),
  };
}

/** A failed Git command is no help to the user as it is. Our own messages pass through. */
function inPlainWords(error: Error & { cmd?: string }): never {
  if (!error.cmd) throw error;
  throw new Error('The project could not be recorded or restored. Close programs that have its files open, and try again.');
}

/** Ids come from saved events. Checking their shape stops one from being read as a Git option. */
function checkIds(...ids: string[]): void {
  if (!ids.every((id) => TREE_ID.test(id))) throw new Error('This checkpoint is damaged.');
}

async function readDiff(git: Git, before: string, after: string): Promise<string> {
  try {
    const diff = await git(['diff-tree', '-r', '-p', '--no-renames', '--no-color', '--no-ext-diff', '--no-textconv', before, after]);
    return diff.length <= MAX_DIFF ? diff : `${diff.slice(0, MAX_DIFF)}\n[The rest of the changes was cut here.]`;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') throw error;
    return '[The changes are too large to show.]';
  }
}
