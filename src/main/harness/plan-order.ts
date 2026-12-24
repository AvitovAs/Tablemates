import type { Task } from '@shared/tasks';
import type { Job } from './raw-plan';

/** Rules about which job waits for which. Pure. */

export function findLoop(jobs: Job[]): boolean {
  const waitsFor = new Map(jobs.map((j) => [j.id, [...j.dependsOn, ...(j.reviews ? [j.reviews] : [])]]));
  const safe = new Set<string>();
  const onPath = new Set<string>();
  const loops = (id: string): boolean => {
    if (onPath.has(id)) return true;
    if (safe.has(id)) return false;
    onPath.add(id);
    const found = (waitsFor.get(id) ?? []).some(loops);
    onPath.delete(id);
    safe.add(id);
    return found;
  };
  return jobs.some((j) => loops(j.id));
}

/** Whatever builds on a reviewed task also waits for the review, so unchecked work is not passed on. */
export function waitForReviews(tasks: Task[]): void {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const waitsFor = (from: string, target: string): boolean =>
    from === target || (byId.get(from)?.dependsOn ?? []).some((d) => waitsFor(d, target));
  for (const task of tasks.filter((t) => !t.reviews)) {
    for (const review of tasks.filter((r) => r.reviews && task.dependsOn.includes(r.reviews))) {
      if (!waitsFor(review.id, task.id)) task.dependsOn = [...new Set([...task.dependsOn, review.id])];
    }
  }
}
