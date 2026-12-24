import type { AgentId } from './agents';
import type { Task, TaskStatus } from './tasks';

/**
 * Everything that happens is one of these events. They are saved in order, sent to the window, and
 * replayed by the History screen. A screen never invents activity: it only shows what an event said.
 *
 * To add an event: add it here, handle it in room-state.ts, and emit it from the main process.
 * Never rename or remove a field, because saved histories still contain it.
 */
export type HarnessEvent =
  | { type: 'request.started'; requestId: string; title: string }
  | { type: 'request.renamed'; requestId: string; title: string }
  | { type: 'request.finished'; requestId: string; outcome: RequestOutcome }
  | { type: 'message.added'; message: ChatMessage }
  | { type: 'plan.made'; requestId: string; tasks: Task[] }
  | { type: 'task.status'; taskId: string; status: TaskStatus }
  | { type: 'task.reassigned'; taskId: string; agents: AgentId[]; reason: string }
  | { type: 'agent.step'; agentId: AgentId; state: AgentState; text: string; taskId?: string }
  | { type: 'helper.changed'; agentId: AgentId; helper: Helper }
  | { type: 'handoff.made'; handoff: Handoff }
  | { type: 'question.asked'; question: Question }
  | { type: 'question.answered'; questionId: string; answer: string }
  | { type: 'approval.requested'; approval: Approval }
  | { type: 'approval.resolved'; approvalId: string; approved: boolean }
  | { type: 'checkpoint.made'; checkpoint: Checkpoint }
  | { type: 'checkpoint.undone'; checkpointId: string }
  | { type: 'usage.added'; agentId: AgentId; tokens: number; costUsd?: number; taskId?: string };

/** An event as it is saved: numbered and timed. */
export interface EventRecord {
  seq: number;
  /** ISO time. */
  at: string;
  event: HarnessEvent;
}

export type RequestOutcome = 'done' | 'failed' | 'stopped';

/** 'idle' shows no bubble; the others are dots, orange "?", green V and red "!". */
export type AgentState = 'idle' | 'thinking' | 'waiting' | 'done' | 'failed';

export interface ChatMessage {
  id: string;
  requestId: string;
  from: 'you' | 'harness' | AgentId;
  text: string;
  /** The split the Lead chose, shown as a list inside its message. */
  jobs?: { agentId: AgentId; job: string }[];
  taskId?: string;
}

/** A smaller agent that an AI opened by itself. */
export interface Helper {
  id: string;
  name: string;
  /** 'unknown' is shown as "Status not reported". */
  state: 'thinking' | 'waiting' | 'done' | 'failed' | 'unknown';
  text: string;
}

export interface Handoff {
  id: string;
  requestId: string;
  taskId: string;
  from: AgentId;
  to: AgentId;
  /** A few words, shown on the paper that slides across the table. */
  label: string;
  content: string;
}

export interface Question {
  id: string;
  requestId: string;
  taskId?: string;
  agentId: AgentId;
  text: string;
  options: string[];
}

export interface Approval {
  id: string;
  requestId: string;
  taskId: string;
  title: string;
  /** The exact command, or the exact change to the file. */
  detail: string;
  /** Why the gate did not allow it by itself. */
  reason: string;
  /** The detail can hold secrets, so the history keeps only the file's path. */
  secret?: boolean;
}

export interface Checkpoint {
  id: string;
  requestId: string;
  taskId: string;
  /** Git tree ids in the private checkpoint store. */
  before: string;
  after: string;
  files: string[];
}
