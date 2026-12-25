import type { AgentId } from '@shared/agents';
import type { RoomState, TaskView } from '@shared/room-state';
import { isWebPage } from '@shared/web-page';

/** Everything one task changed, over all its rounds of fixes. */
export interface TaskFiles {
  taskId: string;
  title: string;
  files: string[];
  undone: boolean;
}

/** What a request changed. */
export interface Changes {
  /** False when the request failed or was stopped. */
  finished: boolean;
  tasks: TaskFiles[];
  /** Builds and tests that were really run. Never what an AI only says it ran. */
  checks: TaskView['checks'];
  /** True when another AI checked the work. */
  reviewed: boolean;
  /** The web page to look at, when there is exactly one. */
  page?: { taskId: string; file: string };
}

/** A later task may have fixed what failed before, so the last result of each command counts. */
export function lastChecks(tasks: TaskView[]): TaskView['checks'] {
  const inOrder = tasks.toSorted((a, b) => (a.startedAt ?? '').localeCompare(b.startedAt ?? ''));
  return [...new Map(inOrder.flatMap((t) => t.checks).map((c) => [c.command, c])).values()];
}

/** What a request that has ended changed. Undefined when that is nothing. */
export function changesOf(room: RoomState, requestId: string): Changes | undefined {
  const request = room.requests.find((r) => r.id === requestId);
  if (!request?.outcome) return undefined;
  const tasks = room.tasks.flatMap((task): TaskFiles[] => {
    const made = room.checkpoints.filter((c) => c.taskId === task.id);
    if (task.requestId !== requestId || !made.length) return [];
    const files = [...new Set(made.flatMap((c) => c.files))].sort();
    return [{ taskId: task.id, title: task.title, files, undone: made.every((c) => c.undone) }];
  });
  const all = room.tasks.filter((t) => t.requestId === requestId);
  const checks = lastChecks(all);
  const reviewed = all.some((t) => t.reviews && t.status === 'done');
  const pages = tasks.flatMap((t) => t.files.filter(isWebPage).map((file) => ({ taskId: t.taskId, file })));
  const page = new Set(pages.map((p) => p.file)).size === 1 ? pages[0] : undefined;
  return tasks.length ? { checks, reviewed, page, finished: request.outcome === 'done', tasks } : undefined;
}

/** A page that opens without errors while another AI still checks it, so that you need not wait to see it. */
export function firstLook(room: RoomState): { taskId: string; file: string; checkedBy: AgentId } | undefined {
  const request = room.requests.at(-1);
  if (!request || request.outcome) return undefined;
  const made = room.tasks.filter((t) => t.requestId === request.id && t.status === 'needs-review');
  const pages = made.flatMap((t) => t.checks.filter((c) => c.page && c.passed).map((c) => ({ taskId: t.id, file: c.command })));
  const checkedBy = room.tasks.find((t) => t.reviews === pages[0]?.taskId)?.agents[0];
  return pages.length === 1 && checkedBy ? { ...pages[0], checkedBy } : undefined;
}
