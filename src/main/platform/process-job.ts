import type { ChildProcess } from 'node:child_process';
import { createJobKeeper, type JobKeeper } from './job-keeper';
import { killTree } from './kill-tree';

export interface ProcessJob {
  /** Settles once the program is watched. Give it no work before that. */
  ready: Promise<void>;
  /** Ends the program and everything it started. Settles when they are gone. */
  kill(): Promise<void>;
  /** Stops watching and ends nothing. */
  release(): Promise<void>;
}

const sharedKeeper = createJobKeeper();

export const warmUpProcessJobs = () => sharedKeeper.warmUp();

/**
 * Watches a program that was just started, so that it can be ended with everything it starts.
 * Call kill or release once it is no longer needed. The first call decides.
 */
export function containProcess(child: ChildProcess, keeper: JobKeeper = sharedKeeper): ProcessJob {
  const { pid } = child;
  if (pid === undefined) return { ready: Promise.resolve(), kill: async () => {}, release: async () => {} };

  const job = keeper.add(pid);
  let ending: Promise<void> | undefined;
  return {
    ready: job.then(() => {}),
    kill: () =>
      (ending ??= job.then(async (id) => {
        if (id !== undefined && (await keeper.kill(id))) return;
        // Without a job, the tree of a program that still runs is the best there is.
        if (child.exitCode === null && child.signalCode === null) await killTree(pid);
      })),
    release: () =>
      (ending ??= job.then(async (id) => {
        if (id !== undefined) await keeper.free(id);
      })),
  };
}
