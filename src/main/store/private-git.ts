import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Runs Git on a repository of our own that watches the project folder from outside. */

export type Git = (args: string[], input?: string) => Promise<string>;

const MAX_OUTPUT = 64 * 1024 * 1024;
const TIMEOUT_MS = 5 * 60_000;
const STALE_LOCK_MS = 2 * 60_000;

export interface PrivateRepo {
  /** The full path of git.exe. A bare name would be looked for in the project folder first. */
  program: string;
  /** Holds the repositories and the empty files that stand in for the user's Git setup. */
  storeDir: string;
  gitDir: string;
  workTree: string;
}

export function privateGit({ program, storeDir, gitDir, workTree }: PrivateRepo): Git {
  const noConfig = join(storeDir, 'empty-config');
  const noHooks = join(storeDir, 'no-hooks');
  const settings = [
    'core.autocrlf=false',
    'core.safecrlf=false',
    'core.longpaths=true',
    'core.quotepath=false',
    'core.fsmonitor=false',
    `core.hooksPath=${noHooks}`,
    `core.excludesFile=${noConfig}`,
    `core.attributesFile=${noConfig}`,
    'gc.auto=0',
    'maintenance.auto=false',
  ].flatMap((setting) => ['-c', setting]);

  // Git reads variables such as GIT_INDEX_FILE, so none may leak in from whoever started the app.
  const inherited = Object.entries(process.env).filter(([name]) => !name.toUpperCase().startsWith('GIT_'));
  const env = {
    ...Object.fromEntries(inherited),
    GIT_DIR: gitDir,
    GIT_WORK_TREE: workTree,
    GIT_CONFIG_GLOBAL: noConfig,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_TERMINAL_PROMPT: '0',
  };

  mkdirSync(noHooks, { recursive: true });
  if (!existsSync(noConfig)) writeFileSync(noConfig, '');

  return (args, input) =>
    new Promise((resolve, reject) => {
      const options = { cwd: workTree, env, windowsHide: true, maxBuffer: MAX_OUTPUT, timeout: TIMEOUT_MS };
      const child = execFile(program, [...settings, ...args], options, (error, stdout) => (error ? reject(error) : resolve(stdout)));
      // Git may exit before it has read everything. The exit code above reports that failure.
      child.stdin?.on('error', () => undefined);
      child.stdin?.end(input ?? '');
    });
}

/** A lock left behind by a crash would block every later snapshot. */
export function removeStaleLock(gitDir: string): void {
  const lock = join(gitDir, 'index.lock');
  if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > STALE_LOCK_MS) rmSync(lock, { force: true });
}
