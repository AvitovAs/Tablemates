import { spawn } from 'node:child_process';
import { createLineSplitter } from './line-splitter';
import { containProcess } from './process-job';

export interface RunOptions {
  program: string;
  args: string[];
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  /** Written to the program's input, which is then closed. Text from the user goes here, never in args. */
  stdin?: string;
  signal?: AbortSignal;
  onStdoutLine?(line: string): void;
  onStderrLine?(line: string): void;
}

export interface ProcessExit {
  /** Null when the program was stopped, or never started because the signal was already aborted. */
  code: number | null;
  /** The last part of what the program wrote to stderr, for error messages. */
  stderrTail: string;
}

const STDERR_LIMIT = 4000;
/** How long to keep reading after the program ended, in case something it started holds the pipes open. */
const DRAIN_MS = 3000;

/**
 * Runs a program without a shell. Aborting the signal ends the program and everything it started,
 * and the promise settles only when they are gone.
 */
export function runProcess(options: RunOptions): Promise<ProcessExit> {
  const { program, args, cwd, env, signal } = options;
  if (signal?.aborted) return Promise.resolve({ code: null, stderrTail: '' });

  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { cwd, env, shell: false, windowsHide: true, stdio: 'pipe' });
    const job = containProcess(child);
    let killed: Promise<void> | undefined;
    let stderrTail = '';
    let callbackError: unknown;
    let drainTimer: NodeJS.Timeout | undefined;

    const kill = () => {
      killed ??= job.kill().then(() => void child.kill());
    };
    // A callback that throws must not take the whole app down.
    const guarded = (callback?: (line: string) => void) => (line: string) => {
      try {
        callback?.(line);
      } catch (error) {
        callbackError ??= error;
        kill();
      }
    };
    const stdout = createLineSplitter(guarded(options.onStdoutLine));
    const stderr = createLineSplitter(guarded(options.onStderrLine));

    child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => {
      stderrTail = (stderrTail + chunk.toString('utf8')).slice(-STDERR_LIMIT);
      stderr.push(chunk);
    });
    child.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') error.message = `Program not found: ${program}`;
      reject(error);
    });
    child.on('exit', () => {
      drainTimer = setTimeout(() => {
        child.stdout.destroy();
        child.stderr.destroy();
      }, DRAIN_MS);
    });
    child.on('close', async (code) => {
      clearTimeout(drainTimer);
      // The last lines may still ask for a kill, so they are read first.
      stdout.end();
      stderr.end();
      signal?.removeEventListener('abort', kill);
      if (killed) await killed;
      else void job.release();
      if (callbackError) reject(callbackError);
      else resolve({ code: signal?.aborted ? null : code, stderrTail });
    });

    signal?.addEventListener('abort', kill, { once: true });
    // A program that exits early closes its input; that shows up in the exit code, not here.
    child.stdin.on('error', () => {});
    // A program gets its input only once it is watched.
    void job.ready.then(() => child.stdin.end(options.stdin ?? ''));
  });
}
