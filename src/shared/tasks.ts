import type { AgentId } from './agents';
import type { RoleId } from './roles';

export type TaskStatus = 'queued' | 'working' | 'needs-review' | 'needs-fixes' | 'waiting' | 'done' | 'failed' | 'stopped';

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  queued: 'Queued',
  working: 'Working',
  'needs-review': 'Needs review',
  'needs-fixes': 'Needs fixes',
  waiting: 'Waiting for you',
  done: 'Done',
  failed: 'Failed',
  stopped: 'Stopped',
};

/** How the AIs on one task work together. The code for each mode is in src/main/harness/modes. */
export type ModeId = 'solo' | 'compare' | 'round-table';

export const MODES: readonly { id: ModeId; name: string; does: string }[] = [
  { id: 'solo', name: 'Relay', does: 'One AI does the task, then its work passes to the next task' },
  { id: 'compare', name: 'Compare', does: 'Several answer separately, and you choose' },
  { id: 'round-table', name: 'Round table', does: 'All discuss one question and produce one agreed answer' },
];

export interface Task {
  id: string;
  requestId: string;
  title: string;
  instructions: string;
  role: RoleId;
  /** Who does it. The first agent leads; the others take part in compare and round-table. */
  agents: AgentId[];
  mode: ModeId;
  dependsOn: string[];
  /** For a review: the task whose work is being checked. */
  reviews?: string;
  /** Project files to show the AI, as paths relative to the project folder. */
  files: string[];
  /** Finished tasks from earlier requests whose results the AI receives. */
  uses?: string[];
  /** The user called this AI by name. */
  direct?: boolean;
}
