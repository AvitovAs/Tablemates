import { randomUUID } from 'node:crypto';
import { EXECUTOR_AGENT } from '@shared/agents';
import type { Task } from '@shared/tasks';
import { isWebPage } from '@shared/web-page';
import { ConnectorError, type Turn, type TurnResult } from '../connectors/connector';
import { openGate, type Authorize } from '../gate/gate';
import { failedPrompt, systemPrompt } from './prompts';
import { checksOf, contextFor, type TaskResult, type Work } from './work';

/** Work on the PC: Claude only, behind the gate, between two checkpoints. */

type Diffs = Pick<TaskResult, 'diff' | 'lastDiff'>;

/**
 * `since` is an earlier state of the project, for fixes: what is returned then holds every change after it.
 * When a check fails at the end, Claude gets one more try.
 */
export async function runExecutor(work: Work, task: Task, prompt: string, step: string, since?: string): Promise<TaskResult> {
  const first = await workOnce(work, task, prompt, step, since);
  const failed = checksOf(work, task).filter((c) => !c.passed);
  // When you called Claude by name, you may want only the result.
  if (!failed.length || task.direct) return first;
  const again = failedPrompt(contextFor(work, task, true), first.text, failed.map((c) => [`${c.command} failed`, ...(c.errors ?? [])].join('\n')));
  try {
    const second = await workOnce(work, task, again, 'Fixing what failed', first.before);
    return { ...second, text: `${first.text}\n\n${second.text}`, lastDiff: [first.lastDiff, second.lastDiff].filter(Boolean).join('\n') || undefined };
  } catch (error) {
    if (error instanceof ConnectorError && error.code === 'stopped') throw error;
    // The new changes wiped these results, but nothing says that they are fixed.
    const known = new Set(checksOf(work, task).map((c) => c.command));
    for (const { fresh: _fresh, ...check } of failed.filter((c) => !known.has(c.command))) {
      work.run.deps.emit({ type: 'check.run', taskId: task.id, ...check });
    }
    // What the second try changed before it broke off is in the files, so the reviewer has to see it.
    const failures = `The second try broke off. Still failing: ${failed.map((c) => c.command).join(', ')}`;
    return { ...first, text: `${first.text}\n\n${failures}`, ...(await changesSince(work, first)) };
  }
}

async function changesSince({ run }: Work, { before, diff }: TaskResult): Promise<Diffs> {
  if (!before) return {};
  const { checkpoints } = run.deps;
  const now = await checkpoints
    .snapshot(run.projectDir)
    .then((after) => checkpoints.changes(run.projectDir, before, after))
    .catch(() => ({ diff }));
  return { diff: now.diff, lastDiff: now.diff };
}

async function workOnce(work: Work, task: Task, prompt: string, step: string, since?: string): Promise<TaskResult> {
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
  let changed: Diffs = {};
  try {
    const system = systemPrompt('executor', settings);
    text = await ask({ agentId: EXECUTOR_AGENT, taskId: task.id, step, system, prompt, work: execute });
  } finally {
    // Also after a failure or a stop: whatever was changed by then can still be undone.
    if (before) changed = await saveCheckpoint(work, task, before, since);
  }
  return { agentId: EXECUTOR_AGENT, text, ...changed, before: since ?? before };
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
async function saveCheckpoint(work: Work, task: Task, before: string, since?: string): Promise<Diffs> {
  const { run } = work;
  const { checkpoints, emit } = run.deps;
  try {
    const after = await checkpoints.snapshot(run.projectDir);
    const { files: changed, added, diff } = await checkpoints.changes(run.projectDir, before, after);
    const files = changed.filter((file) => !(added.includes(file) && run.deps.wasPasted(run.projectDir, file)));
    const all = since ? await checkpoints.changes(run.projectDir, since, after) : { files, diff };
    if (files.length) {
      await checkPages(work, task, all.files);
      const checkpoint = { id: randomUUID(), requestId: run.requestId, taskId: task.id, before, after, files };
      emit({ type: 'checkpoint.made', checkpoint });
    }
    return { diff: all.diff || undefined, lastDiff: diff || undefined };
  } catch {
    run.say('harness', 'Undo will not be available for this step, because the changes could not be recorded.', {
      taskId: task.id,
    });
    return {};
  }
}

const MAX_PAGES = 3;

/** Opens the pages the task made, so that a broken one is found before you see it. */
async function checkPages({ run }: Work, task: Task, files: string[]): Promise<void> {
  if (run.signal.aborted) return;
  for (const file of files.filter(isWebPage).slice(0, MAX_PAGES)) {
    const result = await run.deps.checkPage(run.projectDir, file).catch(() => undefined);
    if (result) run.deps.emit({ type: 'check.run', taskId: task.id, command: file, passed: !result.errors.length, page: true, ...result });
  }
}
