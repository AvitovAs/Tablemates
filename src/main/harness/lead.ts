import type { AgentId, AgentInfo } from '@shared/agents';
import type { Task } from '@shared/tasks';
import type { AgentCaller } from './agent-caller';
import { jsonIn } from '../connectors/json';
import { earlierRequests, earlierResults } from './earlier';
import { checkPlan, type PlanContext } from './plan-rules';
import { listProjectFiles } from './project-files';
import { leadPrompt, leadRetry, leadSystem } from './prompts';
import { PLAN_SCHEMA, readPlan } from './raw-plan';
import type { Run } from './run';
import { clip, messageOf } from './text';

/** Asks the Lead who should do what. When it cannot, the next holder of the role is asked. */

export interface Planned {
  tasks: Task[];
  /** Things the user should know about the split. */
  warnings: string[];
  /** True when the Lead made the split, so an empty one means it simply answered. */
  byLead: boolean;
}

export async function askLead(run: Run, caller: AgentCaller, message: string): Promise<Planned> {
  const settings = run.deps.getSettings();
  const prompt = leadPrompt({
    settings,
    nameOf: run.nameOf,
    canWork: caller.canWork,
    chat: recentChat(run),
    results: earlierResults(run).map((r) => `${r.task.id}: ${r.task.title}${r.cut ? ' (cut off, its changes are in the files)' : ''}`),
    files: listProjectFiles(run.projectDir),
    message,
  });
  const failures: string[] = [];

  for (const leadId of leadsFor(run, caller)) {
    run.lead = leadId;
    try {
      const planned = await split(run, caller, prompt);
      if (planned) {
        if (failures.length) run.say('harness', `${failures.join(' ')} ${run.nameOf(leadId)} led this one instead.`);
        return planned;
      }
      failures.push(`${run.nameOf(leadId)}’s split did not add up.`);
    } catch (error) {
      if (run.signal.aborted) throw error;
      failures.push(`${run.nameOf(leadId)} could not lead. ${messageOf(error)}`);
    }
  }

  const someoneCan = leadsFor(run, caller).some((id) => caller.canWork(id));
  run.say('harness', `${failures.join(' ')} No AI can lead right now. Look at the Team screen${someoneCan ? ', or start your message with @ and a name' : ''}.`);
  return { tasks: [], warnings: [], byLead: false };
}

/** The chosen leads, then everyone else who has a role and can work. */
function leadsFor(run: Run, caller: AgentCaller): AgentId[] {
  const { lead, ...others } = run.deps.getSettings().roles;
  const spare = Object.values(others).filter((role) => role.enabled).flatMap((role) => role.agents);
  return [...new Set([...lead.agents, ...spare.filter(caller.canWork)])];
}

/** Gives the Lead a second try when its split breaks a rule. Undefined when that fails too. */
async function split(run: Run, caller: AgentCaller, prompt: string): Promise<Planned | undefined> {
  const settings = run.deps.getSettings();
  let problems: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await caller.call({
      agentId: run.lead,
      step: 'Choosing who does what',
      system: leadSystem(settings),
      prompt: problems.length ? `${prompt}\n\n${leadRetry(problems)}` : prompt,
      schema: PLAN_SCHEMA,
      work: caller.textWork(run.lead),
    });
    const plan = readPlan(result.structured ?? jsonIn(result.text));
    const checked = plan.problems.length
      ? { ok: false as const, problems: plan.problems }
      : checkPlan(plan.jobs, context(run, caller));
    if (checked.ok) {
      announce(run, plan.title, plan.reply, checked.tasks);
      return { tasks: checked.tasks, warnings: checked.warnings, byLead: true };
    }
    problems = checked.problems;
  }
  return undefined;
}

function announce(run: Run, title: string, reply: string, tasks: Task[]): void {
  if (title) run.deps.emit({ type: 'request.renamed', requestId: run.requestId, title });
  const jobs = tasks.map((t) => ({ agentId: t.agents[0] ?? run.lead, job: t.title }));
  const text = reply || (tasks.length ? 'Here is who does what.' : 'There is nothing for the team to do here.');
  run.say(run.lead, text, jobs.length ? { jobs } : undefined);
}

/** An AI that failed earlier in this request is treated as unable to work. */
function context(run: Run, caller: AgentCaller): PlanContext {
  const agents: AgentInfo[] = run.deps.getAgents().map((a) => ({ ...a, canWork: caller.canWork(a.profile.id) }));
  const earlier = earlierResults(run).map((r) => r.task.id);
  return { roles: run.deps.getSettings().roles, agents, requestId: run.requestId, earlier };
}

/** The last messages before this request, in the same project. */
export function recentChat(run: Run): string[] {
  const here = earlierRequests(run);
  const earlier = run.deps.getRoom().messages.filter((m) => here.has(m.requestId));
  return earlier.slice(-20).map((m) => {
    const from = m.from === 'you' ? 'User' : m.from === 'harness' ? 'App' : run.nameOf(m.from);
    return `${from}: ${clip(m.text, 600)}`;
  });
}
