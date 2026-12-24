import { EXECUTOR_AGENT, type AgentInfo } from '@shared/agents';
import type { Task } from '@shared/tasks';
import type { AgentCaller } from './agent-caller';
import { fallbackPlan } from './fallback-plan';
import { checkPlan, type PlanContext } from './plan-rules';
import { listProjectFiles } from './project-files';
import { leadPrompt, leadRetry, leadSystem } from './prompts';
import { PLAN_SCHEMA, readPlan } from './raw-plan';
import type { Run } from './run';
import { clip, messageOf } from './text';

/** Asks Claude who should do what. */

export interface Planned {
  tasks: Task[];
  /** Things the user should know about the split. */
  warnings: string[];
  /** True when Claude made the split, so an empty one means it simply answered. */
  byLead: boolean;
}

export async function askLead(run: Run, caller: AgentCaller, message: string): Promise<Planned> {
  const settings = run.deps.getSettings();
  const prompt = leadPrompt({
    settings,
    nameOf: run.nameOf,
    canWork: caller.canWork,
    chat: recentChat(run),
    files: listProjectFiles(run.projectDir),
    message,
  });
  let failure = 'Claude’s split did not add up.';

  try {
    let problems: string[] = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await caller.call({
        agentId: EXECUTOR_AGENT,
        step: 'Choosing who does what',
        system: leadSystem(settings),
        prompt: problems.length ? `${prompt}\n\n${leadRetry(problems)}` : prompt,
        schema: PLAN_SCHEMA,
        work: caller.textWork(EXECUTOR_AGENT),
      });
      const plan = readPlan(result.structured ?? parseJson(result.text));
      const checked = plan.problems.length
        ? { ok: false as const, problems: plan.problems }
        : checkPlan(plan.jobs, context(run, caller));
      if (checked.ok) {
        announce(run, plan.title, plan.reply, checked.tasks);
        return { tasks: checked.tasks, warnings: checked.warnings, byLead: true };
      }
      problems = checked.problems;
    }
  } catch (error) {
    if (run.signal.aborted) throw error;
    failure = `Claude could not act as the Lead. ${messageOf(error)}`;
  }

  const { tasks, note } = fallbackPlan(message, context(run, caller));
  run.say('harness', `${failure} ${note}`);
  return { tasks, warnings: [], byLead: false };
}

function announce(run: Run, title: string, reply: string, tasks: Task[]): void {
  if (title) run.deps.emit({ type: 'request.renamed', requestId: run.requestId, title });
  const jobs = tasks.map((t) => ({ agentId: t.agents[0] ?? EXECUTOR_AGENT, job: t.title }));
  const text = reply || (tasks.length ? 'Here is who does what.' : 'There is nothing for the team to do here.');
  run.say(EXECUTOR_AGENT, text, jobs.length ? { jobs } : undefined);
}

/** An AI that failed earlier in this request is treated as unable to work. */
function context(run: Run, caller: AgentCaller): PlanContext {
  const agents: AgentInfo[] = run.deps.getAgents().map((a) => ({ ...a, canWork: caller.canWork(a.profile.id) }));
  return { roles: run.deps.getSettings().roles, agents, requestId: run.requestId };
}

/** The last messages before this request. */
function recentChat(run: Run): string[] {
  const earlier = run.deps.getRoom().messages.filter((m) => m.requestId !== run.requestId);
  return earlier.slice(-20).map((m) => {
    const from = m.from === 'you' ? 'User' : m.from === 'harness' ? 'App' : run.nameOf(m.from);
    return `${from}: ${clip(m.text, 600)}`;
  });
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
