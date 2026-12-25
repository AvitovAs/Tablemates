import { randomUUID } from 'node:crypto';
import { EXECUTOR_AGENT, type AgentId, type AgentInfo } from '@shared/agents';
import { ROLES, type RoleDefinition } from '@shared/roles';
import type { Settings } from '@shared/settings';
import { MODES, type ModeId, type Task } from '@shared/tasks';
import { findLoop, waitForReviews } from './plan-order';
import type { Job } from './raw-plan';
import { pickReviewers } from './reviewers';

/** Turns the Lead's jobs into tasks, or says what is wrong with them. Pure. */

export interface PlanContext {
  roles: Settings['roles'];
  agents: AgentInfo[];
  requestId: string;
  /** Ids of earlier finished tasks. */
  earlier?: string[];
  newId?: () => string;
}

type CheckedPlan = { ok: true; tasks: Task[]; warnings: string[] } | { ok: false; problems: string[] };

const MAX_IN_GROUP = 3;

export function checkPlan(jobs: Job[], context: PlanContext): CheckedPlan {
  const problems: string[] = [];
  const byId = new Map(jobs.map((job) => [job.id, job]));
  if (byId.size !== jobs.length) problems.push('Two jobs have the same id.');
  for (const job of jobs) problems.push(...problemsOf(job, byId, context));
  if (!problems.length && findLoop(jobs)) problems.push('Some jobs wait for each other in a circle.');
  if (problems.length) return { ok: false, problems };

  const newId = context.newId ?? randomUUID;
  const ids = new Map(jobs.map((job) => [job.id, newId()]));
  const realId = (id: string) => ids.get(id) ?? id;
  const tasks: Task[] = jobs.map((job) => {
    const role = job.role as Task['role'];
    const { mode, agents } = team(job, context);
    const dependsOn = [...new Set([...job.dependsOn, ...(job.reviews ? [job.reviews] : [])])];
    const uses = (job.uses ?? []).filter((id) => context.earlier?.includes(id));
    return {
      id: realId(job.id),
      requestId: context.requestId,
      title: job.title,
      instructions: job.instructions || job.title,
      role,
      agents,
      mode,
      dependsOn: dependsOn.map(realId),
      ...(job.reviews ? { reviews: realId(job.reviews) } : {}),
      files: job.files,
      // One that is not there is left out, because the job can still be done.
      ...(uses.length ? { uses } : {}),
    };
  });
  const warnings = pickReviewers(tasks);
  waitForReviews(tasks);
  return { ok: true, tasks, warnings };
}

function problemsOf(job: Job, byId: Map<string, Job>, context: PlanContext): string[] {
  const name = `Job "${job.id}"`;
  const role = ROLES.find((r) => r.id === job.role);
  if (!role) return [`${name} has the unknown role "${job.role}".`];
  if (role.id === 'lead') return [`${name}: the Lead cannot be given a job.`];
  if (!context.roles[role.id].enabled) return [`${name}: the role "${role.id}" is switched off.`];

  const problems: string[] = [];
  if (!MODES.some((m) => m.id === job.mode)) problems.push(`${name} has the unknown mode "${job.mode}".`);
  if (!role.lockedTo && !workers(role, context).length) {
    problems.push(`${name}: no AI that can work holds the role "${role.id}".`);
  }
  for (const id of job.dependsOn) {
    if (id === job.id || !byId.has(id)) problems.push(`${name} depends on "${id}", which is not another job.`);
  }
  if (job.reviews) {
    const target = byId.get(job.reviews);
    if (!target || target === job) problems.push(`${name} reviews "${job.reviews}", which is not another job.`);
    else if (target.reviews) problems.push(`${name} cannot review another review.`);
    if (role.lockedTo) problems.push(`${name}: a review cannot use the role "${role.id}".`);
  }
  return problems;
}

/** Who does the job, and in which mode. */
function team(job: Job, context: PlanContext): { mode: ModeId; agents: AgentId[] } {
  const role = ROLES.find((r) => r.id === job.role) as RoleDefinition;
  if (role.lockedTo) return { mode: 'solo', agents: [EXECUTOR_AGENT] };
  const holders = workers(role, context);
  // A review keeps every holder here, because pickReviewers still has to leave out the authors.
  if (job.reviews) return { mode: 'solo', agents: holders };
  const others = context.agents.filter((a) => a.canWork).map((a) => a.profile.id);
  const group = [...new Set([...holders, ...others])].slice(0, MAX_IN_GROUP);
  const mode = job.mode as ModeId;
  if (mode === 'solo' || group.length < 2) return { mode: 'solo', agents: holders.slice(0, 1) };
  return { mode, agents: group };
}

function workers(role: RoleDefinition, context: PlanContext): AgentId[] {
  return context.roles[role.id].agents.filter((id) => context.agents.some((a) => a.profile.id === id && a.canWork));
}
