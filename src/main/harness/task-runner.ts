import { roleById } from '@shared/roles';
import type { Task } from '@shared/tasks';
import { runExecutor } from './executor-task';
import { runReview } from './review';
import { runSpecialist } from './specialist';
import { clip, messageOf } from './text';
import { closeUnchecked, contextFor, fullResult, hasOpinions, postAnswer, type TaskResult, type Work } from './work';

/** Runs one task from start to end. Returns false when it failed. */
export async function runTask(work: Work, task: Task): Promise<boolean> {
  const { run } = work;
  run.setStatus(task.id, 'working');
  try {
    const result = await perform(work, task);
    work.results.set(task.id, result);
    const hasReviewer = work.tasks.some((t) => t.reviews === task.id);
    run.setStatus(task.id, hasReviewer ? 'needs-review' : 'done');
    passOn(work, task, result);
    return true;
  } catch (error) {
    if (run.signal.aborted) throw error;
    run.setStatus(task.id, 'failed');
    closeUnchecked(work, task);
    run.say('harness', `"${task.title}" failed. ${messageOf(error)}`, { taskId: task.id });
    return false;
  }
}

async function perform(work: Work, task: Task): Promise<TaskResult> {
  const reviewed = work.tasks.find((t) => t.id === task.reviews);
  if (reviewed) return runReview(work, task, reviewed);
  if (task.role !== 'executor') return runSpecialist(work, task);
  const result = await runExecutor(work, task, contextFor(work, task), 'Working on your project');
  postAnswer(work, task, result);
  return result;
}

/** Hands the result to whoever builds on it, or to the Lead when nobody does. */
function passOn({ run, tasks }: Work, task: Task, result: TaskResult): void {
  const next = tasks.filter((t) => t.dependsOn.includes(task.id)).map((t) => t.agents[0] ?? run.lead);
  const label = hasOpinions(task) ? 'Opinions' : roleById(task.role).handsOver;
  for (const to of next.length ? next : [run.lead]) {
    run.handOff(task.id, result.agentId, to, label, clip(fullResult(result), 100_000));
  }
}
