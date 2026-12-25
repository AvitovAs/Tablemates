import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Options } from '@anthropic-ai/claude-agent-sdk';
import { heldInput } from '../../platform/held-input';
import type { JobKeeper } from '../../platform/job-keeper';
import { containProcess, type ProcessJob } from '../../platform/process-job';

/** How long Claude gets to end by itself after a turn, so that it can close its files. */
const EXIT_MS = 5000;

/** Starts Claude so that stopping a turn also ends everything it started, such as a running command. */
export function stoppableProcess(signal: AbortSignal, keeper?: JobKeeper) {
  const abortController = new AbortController();
  let job: ProcessJob | undefined;
  let exited: Promise<unknown> = Promise.resolve();
  let stopping: Promise<void> | undefined;
  let startError: Error | undefined;

  const stop = () => {
    // The processes go first: the SDK's abort ends only Claude itself.
    stopping = Promise.resolve(job?.kill()).then(() => abortController.abort());
  };
  signal.addEventListener('abort', stop, { once: true });

  const spawnClaudeCodeProcess: NonNullable<Options['spawnClaudeCodeProcess']> = ({ command, args, cwd, env }) => {
    const child = spawn(command, args, { cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    exited = new Promise((resolve) => child.on('exit', resolve).on('error', resolve));
    child.on('error', (error: NodeJS.ErrnoException) => {
      if (error.syscall?.startsWith('spawn')) startError = error;
    });
    job = containProcess(child, keeper);
    return {
      // Claude runs nothing before it has its prompt, so it is watched before its first command.
      stdin: heldInput(child.stdin, job.ready),
      stdout: child.stdout,
      get killed() {
        return child.killed;
      },
      get exitCode() {
        return child.exitCode;
      },
      kill: (name) => child.kill(name),
      on: child.on.bind(child),
      once: child.once.bind(child),
      off: child.off.bind(child),
    };
  };

  return {
    options: { abortController, spawnClaudeCodeProcess },
    /** Set when Windows could not start Claude's program. */
    startError: () => startError,
    /** Ends what the turn's commands left running. Settles when nothing of the turn runs any more. */
    async release(): Promise<void> {
      await Promise.race([exited, sleep(EXIT_MS, undefined, { ref: false })]);
      await job?.kill();
      await stopping;
      signal.removeEventListener('abort', stop);
    },
  };
}
