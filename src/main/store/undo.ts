import { existsSync, realpathSync, rmdirSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import type { Git } from './private-git';

/** Puts back exactly the files one task changed, and only when nobody has touched them since. */

export interface UndoTarget {
  before: string;
  after: string;
  files: string[];
}

interface Change {
  added: boolean;
  deleted: boolean;
  path: string;
}

/** Refuses when somebody else changed the same files between two rounds of the task. */
export async function refuseOtherWork(git: Git, rounds: UndoTarget[], files: string[]): Promise<void> {
  for (const [i, round] of rounds.slice(1).entries()) {
    const between = await changesBetween(git, rounds[i]!.after, round.before);
    refuse(between.map((c) => c.path).filter((path) => files.includes(path)));
  }
}

function refuse(changed: string[]): void {
  if (!changed.length) return;
  throw new Error(`Undo was refused, so that newer work is not lost. These files were changed by someone else since: ${changed.join(', ')}`);
}

export async function undoChanges(git: Git, projectDir: string, target: UndoTarget, current: string): Promise<void> {
  const changes = (await changesBetween(git, target.before, target.after)).filter((c) => target.files.includes(c.path));
  refuse(await changedSince(git, projectDir, changes, target.after, current));
  const outside = changes.find((c) => !staysInside(projectDir, c.path));
  if (outside) throw new Error(`Undo was refused: "${outside.path}" now leads outside the project folder.`);

  // Added files go first, so that a file the task turned into a folder can take its place again.
  for (const change of changes.filter((c) => c.added)) remove(projectDir, change.path, changes);

  const restored = changes.filter((c) => !c.added).map((c) => c.path);
  if (!restored.length) return;
  await git(
    ['--literal-pathspecs', 'restore', `--source=${target.before}`, '--worktree', '--pathspec-from-file=-', '--pathspec-file-nul'],
    restored.join('\0'),
  );
}

export async function changesBetween(git: Git, before: string, after: string): Promise<Change[]> {
  const fields = (await git(['diff-tree', '-r', '-z', '--no-renames', '--name-status', before, after])).split('\0');
  const changes: Change[] = [];
  for (let i = 0; i + 1 < fields.length; i += 2) {
    changes.push({ added: fields[i] === 'A', deleted: fields[i] === 'D', path: fields[i + 1] ?? '' });
  }
  return changes;
}

async function changedSince(git: Git, projectDir: string, changes: Change[], after: string, current: string): Promise<string[]> {
  const newer = await changesBetween(git, after, current);
  const overlaps = (a: string, b: string) => a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
  const added = changes.filter((c) => c.added).map((c) => c.path.toLowerCase());
  return changes
    .filter((change) => {
      if (newer.some((n) => overlaps(n.path, change.path))) return true;
      // A file the task deleted may be back as an ignored file, which no snapshot would show. Unless the
      // task itself put something there, such as a folder of the same name.
      const replaced = added.some((path) => overlaps(path, change.path.toLowerCase()));
      return change.deleted && !replaced && existsSync(join(projectDir, change.path));
    })
    .map((change) => change.path);
}

/** True when the path, after following any links on the way, is still inside the project. */
function staysInside(projectDir: string, path: string): boolean {
  if (isAbsolute(path) || path.split(/[\\/]/).includes('..')) return false;
  let existing = resolve(projectDir, path);
  while (!existsSync(existing) && dirname(existing) !== existing) existing = dirname(existing);
  const inside = relative(realpathSync.native(projectDir), realpathSync.native(existing));
  return inside !== '..' && !inside.startsWith(`..${sep}`) && !isAbsolute(inside);
}

function remove(projectDir: string, path: string, changes: Change[]): void {
  rmSync(join(projectDir, path), { force: true });
  // Folders are removed only when one of them has to become a file again.
  const parts = path.split('/').slice(0, -1);
  while (parts.length) {
    const folder = parts.join('/');
    if (changes.some((c) => c.deleted && (c.path === folder || folder.startsWith(`${c.path}/`)))) {
      try {
        rmdirSync(join(projectDir, folder));
      } catch {
        return; // Not empty: it holds something the task did not make.
      }
    }
    parts.pop();
  }
}
