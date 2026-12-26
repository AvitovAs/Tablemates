import type { AgentId } from './agents';
import type { Task, TaskStatus } from './tasks';

/**
 * Everything that happens is one of these events. They are saved in order, sent to the window, and
 * replayed on the Work screen. A screen never invents activity: it only shows what an event said.
 *
 * To add an event: add it here, handle it in room-state.ts, and emit it from the main process.
 * Never rename or remove a field, because saved histories still contain it.
 */
export type HarnessEvent =
  | { type: 'request.started'; requestId: string; title: string; projectDir?: string }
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
  /** A build or test that Claude ran, or a web page that the app opened itself (`page`). */
  | { type: 'check.run'; taskId: string; command: string; passed: boolean; page?: true; errors?: string[]; phone?: number; tried?: Tried }
  | { type: 'checkpoint.undone'; checkpointId: string }
  | { type: 'usage.added'; agentId: AgentId; tokens: number; costUsd?: number; taskId?: string; model?: string };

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
  /** The whole answer, when `text` is only its start. */
  full?: string;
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

/** What happened when the app used a finished page itself. */
export interface Tried {
  /** As Claude wrote them, such as: click "Add". */
  steps: string[];
  /** "failed" means that the page was used and did not do what the steps say. "untried" proves nothing about the page. */
  outcome: 'worked' | 'failed' | 'untried';
  stoppedAt?: string;
  why?: string;
}

/** The label of a handoff that sends work back after a check. */
export const FIXES_LABEL = 'Fixes to make';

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

/** 'again' also says yes to the same command for the rest of the request. */
export type ApprovalAnswer = 'yes' | 'no' | 'again';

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
  /** A command that may be repeated. Missing for files, installs, uploads and whatever is hard to take back. */
  command?: boolean;
  /** Hard to take back, or nobody can say what it does. The card then recommends neither answer. */
  care?: boolean;
  /** You said yes to the same command earlier in this request, so you can now say yes to all of them. */
  repeated?: boolean;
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
