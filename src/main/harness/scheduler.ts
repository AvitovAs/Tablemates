import type { AgentId } from '@shared/agents';
import type { Task } from '@shared/tasks';
import { stoppedError } from '../connectors/connector';

/** Starts each task once the tasks it depends on are done. Each AI does one task at a time. */

interface Schedule {
  tasks: Task[];
  /** The AIs that a task keeps busy. */
  agentsFor(task: Task): AgentId[];
  /** Resolves true when the task succeeded. */
  run(task: Task): Promise<boolean>;
  /** For a task that will never start, because one it depends on did not succeed. */
  skip(task: Task): void;
  signal: AbortSignal;
}

/** Returns true when every task succeeded. */
export async function schedule({ tasks, agentsFor, run, skip, signal }: Schedule): Promise<boolean> {
  let waiting = [...tasks];
  const done = new Set<string>();
  const failed = new Set<string>();
  const busy = new Set<AgentId>();
  const running = new Set<Promise<void>>();

  function start(task: Task): void {
    const agents = [...agentsFor(task)];
    agents.forEach((a) => busy.add(a));
    const job: Promise<void> = run(task)
      .catch(() => false)
      .then((succeeded) => {
        (succeeded ? done : failed).add(task.id);
        agents.forEach((a) => busy.delete(a));
        running.delete(job);
      });
    running.add(job);
  }

  function drop(task: Task): void {
    failed.add(task.id);
    skip(task);
  }

  while (!signal.aborted && (waiting.length || running.size)) {
    let dropped = false;
    waiting = waiting.filter((task) => {
      if (task.dependsOn.some((id) => failed.has(id))) {
        drop(task);
        dropped = true;
        return false;
      }
      if (!task.dependsOn.every((id) => done.has(id)) || agentsFor(task).some((a) => busy.has(a))) return true;
      start(task);
      return false;
    });
    // A dropped task may free others that come earlier in the list, so look again first.
    if (dropped) continue;
    if (running.size) await Promise.race(running);
    else {
      waiting.forEach(drop); // They depend on tasks that are not in this plan.
      waiting = [];
    }
  }
  // Running tasks have been told to stop. Wait for them, so nothing is still touching the project.
  await Promise.all(running);
  if (signal.aborted) throw stoppedError();
  return failed.size === 0;
}
