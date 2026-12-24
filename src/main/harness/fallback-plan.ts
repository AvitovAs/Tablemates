import { randomUUID } from 'node:crypto';
import { ROLES, roleById, type RoleId } from '@shared/roles';
import type { Task } from '@shared/tasks';
import type { PlanContext } from './plan-rules';
import { headline } from './text';

/** Simple keyword rules for when Claude cannot act as the Lead. It never plans work on the PC. Pure. */

const KEYWORDS: readonly [RoleId, RegExp][] = [
  ['security', /\b(security|secure|vulnerab\w*|leak\w*)\b/i],
  ['designer', /\b(design\w*|layout|colou?rs?|mock-?up|styles?|ui|ux|icon|logo)\b/i],
  ['tester', /\b(tests?|testing|test cases?)\b/i],
  ['reviewer', /\b(review\w*|check my|look over)\b/i],
  ['architect', /\b(architect\w*|structure|which technology|stack)\b/i],
  ['planner', /\b(plan\w*|roadmap|steps|break (it )?down)\b/i],
];

const PC_WORK = /\b(run|install|delete|remove|push|commit|release|deploy|publish|apply|save|create|write|open|execute|fix|change|edit)\b/i;

export function fallbackPlan(message: string, context: PlanContext): { tasks: Task[]; note: string } {
  const pcNote = PC_WORK.test(message) ? ' Anything that has to change your PC waits until Claude is back.' : '';
  const wanted = KEYWORDS.find(([, words]) => words.test(message))?.[0];
  const other = ROLES.filter((r) => !r.lockedTo).map((r) => r.id);

  for (const role of [...(wanted ? [wanted] : []), 'coder' as const, ...other]) {
    const setting = context.roles[role];
    const agent = setting.agents.find((id) => context.agents.some((a) => a.profile.id === id && a.canWork));
    if (!setting.enabled || !agent) continue;
    const name = context.agents.find((a) => a.profile.id === agent)?.profile.name ?? agent;
    const task: Task = {
      id: (context.newId ?? randomUUID)(),
      requestId: context.requestId,
      title: headline(message),
      instructions: message,
      role,
      agents: [agent],
      mode: 'solo',
      dependsOn: [],
      files: [],
    };
    return { tasks: [task], note: `I gave this to ${name} as ${roleById(role).name}, as text only.${pcNote}` };
  }
  return { tasks: [], note: `No AI can take this right now. Check the Team screen.${pcNote}` };
}
