import type { AgentId } from '@shared/agents';
import type { Task } from '@shared/tasks';
import { ConnectorError } from '../connectors/connector';
import { MODE_RUNNERS, type Answer } from './modes';
import { systemPrompt } from './prompts';
import { contextFor, hasOpinions, postAnswer, type TaskResult, type Work } from './work';

/** Tasks for the AIs that only answer in text. */

export function runSpecialist(work: Work, task: Task): Promise<TaskResult> {
  const { run } = work;
  const needed = isNeeded(work, task);
  const mode = MODE_RUNNERS[task.agents.length > 1 ? task.mode : 'solo'];
  return mode({
    context: contextFor(work, task),
    seats: task.agents.length,
    ask: (seat, prompt, step) => askSeat(work, task, seat, prompt, step),
    post: (answer) => postAnswer(work, task, answer),
    needed,
    askUser: (agentId, text, options) => run.askUser({ agentId, taskId: task.id, text, options }),
    nameOf: run.nameOf,
  });
}

/** True when another job of the request builds on this one. */
function isNeeded(work: Work, task: Task): boolean {
  return work.tasks.some((t) => t.dependsOn.includes(task.id));
}

/**
 * Asks the AI in one seat of the task. When it cannot work, the next holder of the role takes the
 * seat. `avoid` lists AIs that should only be used when there is nobody else.
 */
export async function askSeat(
  work: Work,
  task: Task,
  seat: number,
  prompt: string,
  step: string,
  avoid: AgentId[] = [],
): Promise<Answer> {
  const { run, caller, ask } = work;
  // Several opinions for the user are not work of a role: a planner would add a task list to each.
  const opinion = hasOpinions(task) && !isNeeded(work, task);
  const tried: AgentId[] = [];
  for (;;) {
    const agentId = task.agents[seat];
    if (!agentId) throw new ConnectorError('failed', 'No AI is left for this task.');
    try {
      const system = systemPrompt(task.role, run.deps.getSettings(), task.direct || opinion);
      const text = await ask({ agentId, taskId: task.id, step, system, prompt, mayAskForFiles: true, work: caller.textWork(agentId) });
      return { agentId, text };
    } catch (error) {
      if (!(error instanceof ConnectorError) || error.code === 'stopped') throw error;
      tried.push(agentId);
      const free = run.deps
        .getSettings()
        .roles[task.role].agents.filter((a) => !tried.includes(a) && !task.agents.includes(a) && caller.canWork(a));
      const next = free.find((a) => !avoid.includes(a)) ?? free[0];
      if (!next) throw error;
      replace(work, task, agentId, next, error.message);
      if (avoid.includes(next)) run.say('harness', 'The author and reviewer are now the same AI.', { taskId: task.id });
    }
  }
}

function replace({ run }: Work, task: Task, from: AgentId, to: AgentId, reason: string): void {
  task.agents = task.agents.map((a) => (a === from ? to : a));
  run.deps.emit({ type: 'task.reassigned', taskId: task.id, agents: task.agents, reason });
  run.say('harness', `${run.nameOf(to)} is taking over from ${run.nameOf(from)}. ${reason}`, { taskId: task.id });
}
