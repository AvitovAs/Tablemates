import { randomUUID } from 'node:crypto';
import { EXECUTOR_AGENT } from '@shared/agents';
import type { Task } from '@shared/tasks';
import { ConnectorError, type Turn, type TurnResult } from '../connectors/connector';
import { openGate, type Authorize } from '../gate/gate';
import { systemPrompt } from './prompts';
import type { TaskResult, Work } from './work';

/** Work on the PC: Claude only, behind the gate, between two checkpoints. */

export async function runExecutor(work: Work, task: Task, prompt: string, step: string): Promise<TaskResult> {
  const { run, caller, ask } = work;
  const problem = caller.whyNot(EXECUTOR_AGENT);
  if (problem) throw new ConnectorError(problem.code, `Claude cannot work on your PC right now. ${problem.message}`);
  const settings = run.deps.getSettings();
  const before = await snapshot(work, task);
  const execute = async (turn: Turn): Promise<TurnResult> => {
    // However the turn ends, what it was still asking the user ends with it.
    const ended = new AbortController();
    try {
      return await run.deps.executor.execute({
        ...turn,
        projectDir: run.projectDir,
        authorize: gateFor(work, task, ended.signal),
        maxHelpers: settings.limits.helpers,
      });
    } finally {
      ended.abort();
    }
  };

  let text = '';
  let diff: string | undefined;
  try {
    const system = systemPrompt('executor', settings);
    text = await ask({ agentId: EXECUTOR_AGENT, taskId: task.id, step, system, prompt, work: execute });
  } finally {
    // Also after a failure or a stop: whatever was changed by then can still be undone.
    if (before) diff = await saveCheckpoint(work, task, before);
  }
  return { agentId: EXECUTOR_AGENT, text, diff };
}

function gateFor({ run }: Work, task: Task, turnEnded: AbortSignal): Authorize {
  const judge = openGate({
    projectDir: run.projectDir,
    requestId: run.requestId,
    taskId: task.id,
    askUser: (approval) => run.askApproval(approval, turnEnded),
  });
  return async (call) => {
    if (run.signal.aborted) return { allowed: false, reason: 'The request was stopped' };
    if (turnEnded.aborted) return { allowed: false, reason: 'The turn has ended' };
    return judge(call);
  };
}

async function snapshot({ run }: Work, task: Task): Promise<string | undefined> {
  const warn = (why: string) => run.say('harness', `Undo will not be available for this step, ${why}.`, { taskId: task.id });
  try {
    if (await run.deps.checkpoints.available()) return await run.deps.checkpoints.snapshot(run.projectDir);
    warn('because Git is not installed on this PC');
  } catch {
    warn('because the project folder could not be recorded');
  }
  return undefined;
}

/** Returns what changed, and records it so that it can be undone. */
async function saveCheckpoint({ run }: Work, task: Task, before: string): Promise<string | undefined> {
  const { checkpoints, emit } = run.deps;
  try {
    const after = await checkpoints.snapshot(run.projectDir);
    const { files, diff } = await checkpoints.changes(run.projectDir, before, after);
    if (!files.length) return undefined;
    const checkpoint = { id: randomUUID(), requestId: run.requestId, taskId: task.id, before, after, files };
    emit({ type: 'checkpoint.made', checkpoint });
    return diff;
  } catch {
    run.say('harness', 'Undo will not be available for this step, because the changes could not be recorded.', {
      taskId: task.id,
    });
    return undefined;
  }
}
