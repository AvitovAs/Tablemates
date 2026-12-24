import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import type { Socket } from 'node:net';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { JOB_KEEPER_SOURCE } from './job-keeper-source';

/** How long the keeper may take to answer. The first answer includes starting PowerShell. */
const ANSWER_MS = 15_000;

export interface KeeperCommand {
  program: string;
  args: string[];
  env?: NodeJS.ProcessEnv;
}

export type JobKeeper = ReturnType<typeof createJobKeeper>;

/** Windows PowerShell is part of every Windows, so no native module has to be built. */
function powershellKeeper(): KeeperCommand {
  // A module path left by PowerShell 7 would break Windows PowerShell.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^psmodulepath$/i.test(name)));
  return {
    program: join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    args: ['-NoProfile', '-NonInteractive', '-Command', 'Add-Type -TypeDefinition $env:TABLEMATES_JOBS; [TablematesJobs]::Run()'],
    env: { ...env, TABLEMATES_JOBS: JOB_KEEPER_SOURCE },
  };
}

/** Talks to one helper program that holds the Windows job objects. It is started when first needed. */
export function createJobKeeper(command: KeeperCommand = powershellKeeper()) {
  let helper: ChildProcessWithoutNullStreams | undefined;
  /** True once a helper has started up, which shows that this PC can run one. */
  let started = false;
  let unusable = false;
  let lastJob = 0;
  const waiting = new Map<number, (ok: boolean) => void>();

  function start(): ChildProcessWithoutNullStreams {
    const child = spawn(command.program, command.args, { env: command.env, windowsHide: true, stdio: 'pipe' });
    const gone = () => {
      if (helper !== child) return;
      helper = undefined;
      unusable ||= !started;
      waiting.forEach((answer) => answer(false));
    };
    child.on('error', gone);
    child.on('exit', gone);
    child.stdin.on('error', () => {});
    child.stderr.resume();
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (line === 'ready') started = true;
      const [job, said] = line.split(' ');
      waiting.get(Number(job))?.(said === 'ok');
    });
    // The helper must not keep the app open. When the app ends, its input closes and it ends too.
    child.unref();
    for (const pipe of [child.stdin, child.stdout, child.stderr]) (pipe as Socket).unref();
    return child;
  }

  function ask(job: number, request: string): Promise<boolean> {
    const current = helper;
    if (!current) return Promise.resolve(false);
    return new Promise((resolve) => {
      const answer = (ok: boolean) => {
        clearTimeout(timer);
        waiting.delete(job);
        resolve(ok);
      };
      const timer = setTimeout(() => {
        answer(false);
        // A helper that never started up is stopped. One that did may hold the jobs of other runs.
        if (!started) current.kill();
      }, ANSWER_MS);
      waiting.set(job, answer);
      current.stdin.write(`${request}\n`);
    });
  }

  const warmUp = () => {
    if (unusable) return;
    try {
      helper ??= start();
    } catch {
      // Windows can refuse to start a program at once, for example under a security rule.
      unusable = true;
    }
  };

  return {
    /** Starts the helper ahead of time, so that the first run does not wait for it. */
    warmUp,
    /** Puts a process in a new job. Undefined when that is not possible. */
    async add(pid: number): Promise<number | undefined> {
      warmUp();
      const job = ++lastJob;
      return (await ask(job, `add ${job} ${pid}`)) ? job : undefined;
    },
    /** Ends everything in the job and waits until it is gone. */
    kill: (job: number) => ask(job, `kill ${job}`),
    /** Gives the job up and leaves its processes running. */
    free: (job: number) => ask(job, `free ${job}`),
  };
}
