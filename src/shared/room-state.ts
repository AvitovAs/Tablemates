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
  Tried,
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
}

export interface RequestView {
  id: string;
  title: string;
  startedAt: string;
  finishedAt?: string;
  /** Missing in histories from before version 0.2. */
  projectDir?: string;
  /** Missing while the request is running. */
  outcome?: RequestOutcome;
}

export interface Check {
  command: string;
  passed: boolean;
  /** The command is the name of a web page that the app opened itself. */
  page?: true;
  errors?: string[];
  /** How many pixels the page sticks out at the side on a phone. */
  phone?: number;
  /** What happened when the app used the page. */
  tried?: Tried;
  /** Run since the task's last recorded changes. */
  fresh: boolean;
}

export interface TaskView extends Task {
  status: TaskStatus;
  startedAt?: string;
  finishedAt?: string;
  tokens: number;
  /** The builds and tests that were really run, each with its last result. */
  checks: Check[];
}

export interface SeatView {
  state: AgentState;
  text: string;
  taskId?: string;
  /** When the AI last gave a sign of life. */
  at?: string;
  helpers: Helper[];
}

const EMPTY_SEAT: SeatView = { state: 'idle', text: 'Ready', helpers: [] };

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
  };
}

/** Applies one event and returns the new state. Pure, so it is easy to test and to replay. */
export function applyEvent(state: RoomState, { event, at }: EventRecord): RoomState {
  switch (event.type) {
    case 'request.started':
      return {
        ...state,
        requests: [...state.requests, { id: event.requestId, title: event.title, projectDir: event.projectDir, startedAt: at }],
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
        tasks: [...state.tasks, ...event.tasks.map((t): TaskView => ({ ...t, status: 'queued', tokens: 0, checks: [] }))],
      };
    case 'task.status':
      return { ...state, tasks: patch(state.tasks, event.taskId, (task) => statusChange(task, event.status, at)) };
    case 'task.reassigned':
      return { ...state, tasks: patch(state.tasks, event.taskId, () => ({ agents: event.agents })) };
    case 'agent.step':
      return { ...state, seats: { ...state.seats, [event.agentId]: nextSeat(seatOf(state, event.agentId), event, at) } };
    case 'helper.changed': {
      const seat = seatOf(state, event.agentId);
      return { ...state, seats: { ...state.seats, [event.agentId]: { ...seat, at, helpers: upsert(seat.helpers, event.helper) } } };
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
      return {
        ...state,
        // A result from before these changes says nothing about them.
        tasks: patch(state.tasks, event.checkpoint.taskId, (t) => ({ checks: t.checks.filter((c) => c.fresh).map((c) => ({ ...c, fresh: false })) })),
        checkpoints: [...state.checkpoints, { ...event.checkpoint, undone: false }],
      };
    case 'check.run': {
      const { type: _type, taskId: _task, ...check } = event;
      return { ...state, tasks: patch(state.tasks, event.taskId, (t) => ({ checks: [...t.checks.filter((c) => c.command !== check.command), { ...check, fresh: true }] })) };
    }
    case 'checkpoint.undone':
      return { ...state, checkpoints: patch(state.checkpoints, event.checkpointId, () => ({ undone: true })) };
    case 'usage.added':
      return event.taskId ? { ...state, tasks: patch(state.tasks, event.taskId, (task) => ({ tokens: task.tokens + event.tokens })) } : state;
    default:
      // An event from a newer version of the app. Skipping it keeps old and new histories readable.
      return state;
  }
}

export function buildRoom(records: readonly EventRecord[]): RoomState {
  return records.reduce(applyEvent, emptyRoom());
}

/** Only what belongs to one project. Requests from old histories do not name theirs, so they always show. */
export function roomOf(state: RoomState, projectDir: string | null): RoomState {
  const others = new Set(state.requests.filter((r) => r.projectDir && r.projectDir !== projectDir).map((r) => r.id));
  if (!others.size) return state;
  const here = <T extends { requestId: string }>(items: T[]) => items.filter((item) => !others.has(item.requestId));
  const last = state.requests.at(-1);
  return {
    ...state,
    requests: state.requests.filter((r) => !others.has(r.id)),
    messages: here(state.messages),
    tasks: here(state.tasks),
    handoffs: here(state.handoffs),
    questions: here(state.questions),
    approvals: here(state.approvals),
    checkpoints: here(state.checkpoints),
    // The seats show the newest request.
    seats: last && others.has(last.id) ? {} : state.seats,
  };
}

/** The title of the first request in each folder: what it was made for. */
export function projectTopics({ requests }: RoomState): Record<string, string> {
  const topics: Record<string, string> = {};
  for (const { projectDir, title } of requests) if (projectDir) topics[projectDir] ??= title;
  return topics;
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
function nextSeat(seat: SeatView, step: { state: AgentState; text: string; taskId?: string }, at: string): SeatView {
  const sameWork = seat.taskId === step.taskId;
  return { state: step.state, text: step.text, taskId: step.taskId, at, helpers: sameWork ? seat.helpers : [] };
}

function patch<T extends { id: string }>(items: T[], id: string, change: (item: T) => Partial<T>): T[] {
  return items.map((item) => (item.id === id ? { ...item, ...change(item) } : item));
}

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item];
}
