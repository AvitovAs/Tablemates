import { randomUUID } from 'node:crypto';
import type { RequestOutcome } from '@shared/events';
import type { Task } from '@shared/tasks';
import { createAgentCaller } from './agent-caller';
import { createAsk } from './ask-agent';
import { askLead, recentChat, type Planned } from './lead';
import { mentionTask, type Mention } from './mention';
import { listProjectFiles } from './project-files';
import { report } from './report';
import type { Run } from './run';
import { schedule } from './scheduler';
import { runTask } from './task-runner';
import { closeUnchecked, type Work } from './work';

/** One request, from the user's message to the report. */
export async function runRequest(run: Run, request: string, mention: Mention | null): Promise<RequestOutcome> {
  const caller = createAgentCaller(run);
  const { tasks, warnings, byLead }: Planned = mention
    ? {
        tasks: [mentionTask(mention, run.deps.getSettings().roles, run.requestId, randomUUID(), listProjectFiles(run.projectDir))],
        warnings: [],
        byLead: false,
      }
    : await askLead(run, caller, request);
  if (!tasks.length) return byLead ? 'done' : 'failed';

  run.deps.emit({ type: 'plan.made', requestId: run.requestId, tasks: tasks.map((t) => ({ ...t })) });
  warnings.forEach((warning) => run.say('harness', warning));

  const work: Work = { run, caller, ask: createAsk(run, caller), request, tasks, results: new Map(), chat: mention ? recentChat(run) : [] };
  const succeeded = await schedule({
    tasks,
    agentsFor: (task) => busyFor(tasks, task),
    run: (task) => runTask(work, task),
    skip: (task) => skip(work, task),
    signal: run.signal,
  });
  await report(work, succeeded);
  return succeeded ? 'done' : 'failed';
}

/** A review keeps its author free too, because the author makes the fixes. */
function busyFor(tasks: Task[], task: Task) {
  const reviewed = tasks.find((t) => t.id === task.reviews);
  return [...task.agents, ...(reviewed?.agents.slice(0, 1) ?? [])];
}

function skip(work: Work, task: Task): void {
  work.run.setStatus(task.id, 'stopped');
  closeUnchecked(work, task);
}
