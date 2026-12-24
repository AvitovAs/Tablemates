import type { AgentId } from './agents';
import type {
  AgentState,
  Approval,
  ChatMessage,
  Checkpoint,
  EventRecord,
  Handoff,
  Helper,
  Question,
  RequestOutcome,
} from './events';
import type { Task, TaskStatus } from './tasks';

/** What the screens draw. It is always built from events, so live and replayed views cannot differ. */
export interface RoomState {
  requests: RequestView[];
  messages: ChatMessage[];
  tasks: TaskView[];
  seats: Record<AgentId, SeatView>;
  handoffs: Handoff[];
  questions: Question[];
  approvals: Approval[];
  checkpoints: (Checkpoint & { undone: boolean })[];
  usage: Record<AgentId, { tokens: number; costUsd: number }>;
}

export interface RequestView {
  id: string;
  title: string;
  startedAt: string;
  finishedAt?: string;
  /** Missing while the request is running. */
  outcome?: RequestOutcome;
}

export interface TaskView extends Task {
  status: TaskStatus;
  startedAt?: string;
  finishedAt?: string;
  tokens: number;
  costUsd: number;
}

export interface SeatView {
  state: AgentState;
  text: string;
  taskId?: string;
  helpers: Helper[];
}

export const EMPTY_SEAT: SeatView = { state: 'idle', text: 'Ready', helpers: [] };

export function emptyRoom(): RoomState {
  return {
    requests: [],
    messages: [],
    tasks: [],
    seats: {},
    handoffs: [],
    questions: [],
    approvals: [],
    checkpoints: [],
    usage: {},
  };
}

/** Applies one event and returns the new state. Pure, so it is easy to test and to replay. */
export function applyEvent(state: RoomState, { event, at }: EventRecord): RoomState {
  switch (event.type) {
    case 'request.started':
      return {
        ...state,
        requests: [...state.requests, { id: event.requestId, title: event.title, startedAt: at }],
        seats: {},
      };
    case 'request.renamed':
      return { ...state, requests: patch(state.requests, event.requestId, () => ({ title: event.title })) };
    case 'request.finished':
      return finishRequest(state, event.requestId, event.outcome, at);
    case 'message.added':
      return { ...state, messages: [...state.messages, event.message] };
    case 'plan.made':
      return {
        ...state,
        tasks: [...state.tasks, ...event.tasks.map((t): TaskView => ({ ...t, status: 'queued', tokens: 0, costUsd: 0 }))],
      };
    case 'task.status':
      return { ...state, tasks: patch(state.tasks, event.taskId, (task) => statusChange(task, event.status, at)) };
    case 'task.reassigned':
      return { ...state, tasks: patch(state.tasks, event.taskId, () => ({ agents: event.agents })) };
    case 'agent.step':
      return { ...state, seats: { ...state.seats, [event.agentId]: nextSeat(seatOf(state, event.agentId), event) } };
    case 'helper.changed': {
      const seat = seatOf(state, event.agentId);
      return { ...state, seats: { ...state.seats, [event.agentId]: { ...seat, helpers: upsert(seat.helpers, event.helper) } } };
    }
    case 'handoff.made':
      return { ...state, handoffs: [...state.handoffs, event.handoff] };
    case 'question.asked':
      return { ...state, questions: [...state.questions, event.question] };
    case 'question.answered':
      return { ...state, questions: state.questions.filter((q) => q.id !== event.questionId) };
    case 'approval.requested':
      return { ...state, approvals: [...state.approvals, event.approval] };
    case 'approval.resolved':
      return { ...state, approvals: state.approvals.filter((a) => a.id !== event.approvalId) };
    case 'checkpoint.made':
      return { ...state, checkpoints: [...state.checkpoints, { ...event.checkpoint, undone: false }] };
    case 'checkpoint.undone':
      return { ...state, checkpoints: patch(state.checkpoints, event.checkpointId, () => ({ undone: true })) };
    case 'usage.added':
      return addUsage(state, event.agentId, event.tokens, event.costUsd ?? 0, event.taskId);
    default:
      // An event from a newer version of the app. Skipping it keeps old and new histories readable.
      return state;
  }
}

export function buildRoom(records: readonly EventRecord[]): RoomState {
  return records.reduce(applyEvent, emptyRoom());
}

export function seatOf(state: RoomState, agentId: AgentId): SeatView {
  return state.seats[agentId] ?? EMPTY_SEAT;
}

/** The request being worked on now, if any. */
export function activeRequest(state: RoomState): RequestView | undefined {
  return state.requests.find((r) => !r.outcome);
}

const OPEN_STATUSES: readonly TaskStatus[] = ['queued', 'working', 'needs-review', 'needs-fixes', 'waiting'];

function finishRequest(state: RoomState, requestId: string, outcome: RequestOutcome, at: string): RoomState {
  const seats = Object.fromEntries(Object.entries(state.seats).map(([id, seat]) => [id, endSeat(seat, outcome)]));
  return {
    ...state,
    seats,
    requests: patch(state.requests, requestId, () => ({ outcome, finishedAt: at })),
    tasks: state.tasks.map((t) =>
      t.requestId === requestId && OPEN_STATUSES.includes(t.status) ? { ...t, status: 'stopped' as const, finishedAt: at } : t,
    ),
    questions: state.questions.filter((q) => q.requestId !== requestId),
    approvals: state.approvals.filter((a) => a.requestId !== requestId),
  };
}

function isBusy(state: AgentState | Helper['state']): boolean {
  return state === 'thinking' || state === 'waiting';
}

/** Nothing works on after its request. A helper that never reported its status keeps saying so. */
function endSeat(seat: SeatView, outcome: RequestOutcome): SeatView {
  const ended: Pick<Helper, 'state' | 'text'> =
    outcome === 'done' ? { state: 'done', text: 'Done' } : { state: 'failed', text: 'Stopped' };
  const helpers = seat.helpers.map((h) => (isBusy(h.state) ? { ...h, ...ended } : h));
  return isBusy(seat.state) ? { ...seat, state: 'idle', text: 'Ready', helpers } : { ...seat, helpers };
}

function statusChange(task: TaskView, status: TaskStatus, at: string): Partial<TaskView> {
  const ended = status === 'done' || status === 'failed' || status === 'stopped';
  return { status, startedAt: task.startedAt ?? (status === 'working' ? at : undefined), finishedAt: ended ? at : undefined };
}

/** Helpers belong to one piece of work, so they are cleared when the agent moves to another task. */
function nextSeat(seat: SeatView, step: { state: AgentState; text: string; taskId?: string }): SeatView {
  const sameWork = seat.taskId === step.taskId;
  return { state: step.state, text: step.text, taskId: step.taskId, helpers: sameWork ? seat.helpers : [] };
}

function addUsage(state: RoomState, agentId: AgentId, tokens: number, costUsd: number, taskId?: string): RoomState {
  const before = state.usage[agentId] ?? { tokens: 0, costUsd: 0 };
  return {
    ...state,
    usage: { ...state.usage, [agentId]: { tokens: before.tokens + tokens, costUsd: before.costUsd + costUsd } },
    tasks: taskId
      ? patch(state.tasks, taskId, (t) => ({ tokens: t.tokens + tokens, costUsd: t.costUsd + costUsd }))
      : state.tasks,
  };
}

function patch<T extends { id: string }>(items: T[], id: string, change: (item: T) => Partial<T>): T[] {
  return items.map((item) => (item.id === id ? { ...item, ...change(item) } : item));
}

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item];
}
