import { EXECUTOR_AGENT, type AgentId } from '@shared/agents';
import { FIXES_LABEL } from '@shared/events';
import type { RoomState, TaskView } from '@shared/room-state';
import type { Task } from '@shared/tasks';
import type { Run } from './run';

/** What the team did before in the same project, so that "OK, build it" can use the plan from last time. */

const MAX_RESULTS = 8;

interface EarlierResult {
  task: Task;
  /** The result, as it was passed on. */
  result: { from: AgentId; content: string };
  /** It was stopped or failed after it had changed files, and those changes are still there. */
  cut: boolean;
}

/** Ids of the requests before this one, in the same project. Old histories do not name their project. */
export function earlierRequests(run: Run): Set<string> {
  const same = run.deps.getRoom().requests.filter((r) => r.id !== run.requestId && (!r.projectDir || r.projectDir === run.projectDir));
  return new Set(same.map((r) => r.id));
}

/** The newest finished tasks, oldest first, and work that was cut off with its changes still in the files. */
export function earlierResults(run: Run): EarlierResult[] {
  const room = run.deps.getRoom();
  const { tasks, handoffs, checkpoints } = room;
  const here = earlierRequests(run);
  const undone = new Set(checkpoints.filter((c) => c.undone).map((c) => c.taskId));
  return tasks
    .filter((task) => !undone.has(task.id) && here.has(task.requestId) && !task.reviews)
    .flatMap((task): EarlierResult[] => {
      const result = handoffs.filter((h) => h.taskId === task.id).at(-1);
      const files = cutOffFiles(room, task);
      if (!files.length) return result ? [{ task, result, cut: false }] : [];
      const note = `This was cut off before it was finished. What it had changed is still in these files: ${files.join(', ')}`;
      return [{ task, result: { from: EXECUTOR_AGENT, content: result ? `${note}\n\n${result.content}` : note }, cut: true }];
    })
    .slice(-MAX_RESULTS);
}

/** The files that hold the unfinished changes of a task. */
function cutOffFiles({ tasks, handoffs, checkpoints }: RoomState, task: TaskView): string[] {
  if (task.status === 'done') return [];
  const review = tasks.find((t) => t.reviews === task.id);
  const lastHandoff = handoffs.filter((h) => h.taskId === task.id || (h.taskId === review?.id && h.label === FIXES_LABEL)).at(-1);
  // Its result was passed on, and no fixes were asked for since: only the check was cut off.
  if (lastHandoff?.taskId === task.id) return [];
  const files = [...new Set(checkpoints.filter((c) => c.taskId === task.id).flatMap((c) => c.files))];
  const later = checkpoints.slice(checkpoints.findLastIndex((c) => c.taskId === task.id) + 1);
  // Once a later task worked on the same files, being cut off is history.
  return later.some((c) => c.files.some((f) => files.includes(f))) ? [] : files;
}
