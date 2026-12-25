import type { Task } from '@shared/tasks';
import { systemPrompt, inputFrom, reportPrompt } from './prompts';
import { clip } from './text';
import type { Work } from './work';

/** Ends a request that needs a last word: one with several separate answers, or one that failed. */
export async function report(work: Work, succeeded: boolean): Promise<void> {
  const { run, caller, tasks } = work;
  // An answer that joins the others is already in the chat, so another turn would only repeat it.
  if (separateAnswers(tasks) > 1 && caller.canWork(run.lead) && !caller.limit.isReached()) {
    try {
      const { text } = await caller.call({
        agentId: run.lead,
        step: 'Writing the report',
        system: systemPrompt('lead', run.deps.getSettings()),
        prompt: reportPrompt(work.request, outcomes(work)),
        work: caller.textWork(run.lead),
      });
      run.say(run.lead, text);
      return;
    } catch (error) {
      if (run.signal.aborted) throw error;
    }
  }
  if (separateAnswers(tasks) > 1 || !succeeded) run.say('harness', simpleReport(work, succeeded));
}

/** How many answers no later task has used. A check of the work is not an answer of its own. */
function separateAnswers(tasks: Task[]): number {
  const work = tasks.filter((t) => !t.reviews);
  return work.filter((t) => !work.some((other) => other.dependsOn.includes(t.id))).length;
}

function outcomes({ run, tasks, results }: Work): string[] {
  return tasks.map((task) => {
    const result = results.get(task.id);
    if (!result) return `"${task.title}" failed or did not run.`;
    return inputFrom(task.title, run.nameOf(result.agentId), clip(result.text, 3000));
  });
}

function simpleReport({ tasks, results }: Work, succeeded: boolean): string {
  const names = (done: boolean) =>
    tasks
      .filter((t) => results.has(t.id) === done)
      .map((t) => `"${t.title}"`)
      .join(', ');
  if (succeeded) return `Done: ${names(true)}.`;
  return `Not everything worked. Failed or not run: ${names(false) || 'a check of the work'}.`;
}
