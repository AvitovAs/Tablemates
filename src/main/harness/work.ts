import type { AgentId } from '@shared/agents';
import type { Tried } from '@shared/events';
import type { Task } from '@shared/tasks';
import type { AgentCaller } from './agent-caller';
import type { Ask } from './ask-agent';
import { earlierResults } from './earlier';
import { readProjectFiles } from './project-files';
import { inputFrom, taskPrompt } from './prompts';
import type { Run } from './run';
import { startOf, withoutMarkers } from './text';

export interface TaskResult {
  agentId: AgentId;
  text: string;
  /** What an executor task changed in the project. */
  diff?: string;
  /** Only the changes of the last round of fixes. */
  lastDiff?: string;
  /** The project as it was before the first of those changes. */
  before?: string;
}

/** The tasks of one request and what has come out of them so far. */
export interface Work {
  run: Run;
  caller: AgentCaller;
  ask: Ask;
  /** The user's message. */
  request: string;
  /** For an AI that was called by name: what was said before. The Lead's jobs hold all they need. */
  chat: string[];
  tasks: Task[];
  results: Map<string, TaskResult>;
}

/** For a check that will not happen. Finished work counts as done, unless the reviewer's fixes were not made. */
export function closeUnchecked({ run, results }: Work, review: Task): void {
  if (!review.reviews || !results.has(review.reviews)) return;
  const target = run.deps.getRoom().tasks.find((t) => t.id === review.reviews);
  run.setStatus(review.reviews, target?.status === 'needs-fixes' ? 'failed' : 'done');
}

/** Posts an answer in the chat. When others build on it, the chat shows the start of a long one. */
export function postAnswer({ run, tasks }: Work, task: Task, { agentId, text }: TaskResult): void {
  const whole = withoutMarkers(text);
  const short = tasks.length > 1 ? startOf(whole) : whole;
  run.say(agentId, short, { taskId: task.id, full: short === whole ? undefined : whole });
}

/** The builds, tests and pages that were really checked, with their last result. */
export function checksOf({ run }: Work, task: Task) {
  return run.deps.getRoom().tasks.find((t) => t.id === task.id)?.checks ?? [];
}

/** What the app did in a page and how it went, for an AI. */
export function describeTried({ steps, outcome, stoppedAt, why }: Tried): string {
  const did = `the app did these steps in it, with nothing saved before: ${steps.join('; ')}.`;
  if (outcome === 'worked') return `${did} All of them worked.`;
  return `${did} It ${outcome === 'failed' ? 'failed' : 'could not go on'}${stoppedAt ? ` at: ${stoppedAt}` : ''} (${why ?? 'unknown'}).`;
}

/** True when several AIs answer the same task, instead of one doing it. */
export function hasOpinions(task: Task): boolean {
  return task.agents.length > 1 && task.mode !== 'solo';
}

export function fullResult({ text, diff: all, lastDiff }: TaskResult, lastRoundOnly = false): string {
  const diff = lastRoundOnly ? lastDiff : all;
  return diff ? `${text}\n\nThe changes made to the files:\n${diff}` : text;
}

/** Everything an AI is told about one task. `again`: Claude's second time, when the code written for it is already in the files. */
export function contextFor(work: Work, task: Task, again = false): string {
  // A review gets the work it checks separately, so it is not repeated here.
  const inputs = task.dependsOn.filter((id) => id !== task.reviews).flatMap((id) => {
    const before = work.tasks.find((t) => t.id === id);
    const result = work.results.get(id);
    if (!before || !result || (again && before.role === 'coder')) return [];
    return [inputFrom(before.title, work.run.nameOf(result.agentId), fullResult(result))];
  });
  const used = earlierResults(work.run).filter((r) => task.uses?.includes(r.task.id) && !(again && r.task.role === 'coder'));
  inputs.unshift(...used.map(({ task: t, result }) => inputFrom(t.title, work.run.nameOf(result.from), result.content)));
  const reviewed = work.tasks.find((t) => t.id === task.reviews);
  const files = [...new Set([...task.files, ...(reviewed?.files ?? [])])];
  if (task.role === 'executor') {
    // Claude reads the project itself, so the names are enough.
    return taskPrompt({ request: work.request, chat: work.chat, task, inputs, files: files.map((file) => `- ${file}`).join('\n') });
  }
  return taskPrompt({ request: work.request, chat: work.chat, task, inputs, files: readProjectFiles(work.run.projectDir, files) });
}
