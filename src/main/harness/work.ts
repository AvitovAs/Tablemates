import type { AgentId } from '@shared/agents';
import type { Task } from '@shared/tasks';
import type { AgentCaller } from './agent-caller';
import type { Ask } from './ask-agent';
import { readProjectFiles } from './project-files';
import { inputFrom, taskPrompt } from './prompts';
import type { Run } from './run';

export interface TaskResult {
  agentId: AgentId;
  text: string;
  /** What an executor task changed in the project. */
  diff?: string;
}

/** The tasks of one request and what has come out of them so far. */
export interface Work {
  run: Run;
  caller: AgentCaller;
  ask: Ask;
  /** The user's message. */
  request: string;
  tasks: Task[];
  results: Map<string, TaskResult>;
}

/** For a check that will not happen: the work it was to check is finished, so it counts as done. */
export function closeUnchecked({ run, results }: Work, review: Task): void {
  if (review.reviews && results.has(review.reviews)) run.setStatus(review.reviews, 'done');
}

export function fullResult({ text, diff }: TaskResult): string {
  return diff ? `${text}\n\nThe changes made to the files:\n${diff}` : text;
}

/** Everything an AI is told about one task. */
export function contextFor(work: Work, task: Task): string {
  // A review gets the work it checks separately, so it is not repeated here.
  const inputs = task.dependsOn.filter((id) => id !== task.reviews).flatMap((id) => {
    const before = work.tasks.find((t) => t.id === id);
    const result = work.results.get(id);
    if (!before || !result) return [];
    return [inputFrom(before.title, work.run.nameOf(result.agentId), fullResult(result))];
  });
  const reviewed = work.tasks.find((t) => t.id === task.reviews);
  const files = [...new Set([...task.files, ...(reviewed?.files ?? [])])];
  return taskPrompt({ request: work.request, task, inputs, files: readProjectFiles(work.run.projectDir, files) });
}
