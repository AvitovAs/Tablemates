import type { AgentId } from '@shared/agents';
import type { Task } from '@shared/tasks';

/**
 * Chooses one reviewer for each review task, so that nobody checks their own work when another AI
 * can. Each review task comes in with every AI that could do it. Returns warnings for the user.
 */
export function pickReviewers(tasks: Task[]): string[] {
  const warnings: string[] = [];
  const byId = new Map(tasks.map((t) => [t.id, t]));
  for (const review of tasks) {
    const target = review.reviews ? byId.get(review.reviews) : undefined;
    if (!target) continue;
    const author = target.agents[0];
    const coders = target.role === 'executor' ? codersBehind(target, byId) : [];
    const notAuthor = review.agents.filter((a) => a !== author);
    const fresh = notAuthor.filter((a) => !coders.includes(a));
    const reviewer = fresh[0] ?? notAuthor[0] ?? review.agents[0];
    if (reviewer === undefined) continue;
    if (reviewer === author || coders.includes(reviewer)) {
      warnings.push(`For "${review.title}", the author and reviewer are the same AI, so treat its approval with care.`);
    }
    review.agents = [reviewer];
  }
  return warnings;
}

/** Who wrote the proposals that an executor task builds on. */
function codersBehind(task: Task, byId: Map<string, Task>): AgentId[] {
  return task.dependsOn.flatMap((id) => {
    const before = byId.get(id);
    if (!before) return [];
    const own = before.role === 'coder' ? before.agents.slice(0, 1) : [];
    return [...own, ...codersBehind(before, byId)];
  });
}
