import { EXECUTOR_AGENT } from '@shared/agents';
import { systemPrompt, inputFrom, reportPrompt } from './prompts';
import { clip } from './text';
import type { Work } from './work';

/** The last message of a request: what was done and what is left. */
export async function report(work: Work, succeeded: boolean): Promise<void> {
  const { run, caller, tasks } = work;
  // One task has already said what it did, so another turn would add nothing.
  if (tasks.length > 1 && caller.canWork(EXECUTOR_AGENT) && !caller.limit.isReached()) {
    try {
      const { text } = await caller.call({
        agentId: EXECUTOR_AGENT,
        step: 'Writing the report',
        system: systemPrompt('lead', run.deps.getSettings()),
        prompt: reportPrompt(work.request, outcomes(work)),
        work: caller.textWork(EXECUTOR_AGENT),
      });
      run.say(EXECUTOR_AGENT, text);
      return;
    } catch (error) {
      if (run.signal.aborted) throw error;
    }
  }
  run.say('harness', simpleReport(work, succeeded));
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
