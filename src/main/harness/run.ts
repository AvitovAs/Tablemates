import { randomUUID } from 'node:crypto';
import { EXECUTOR_AGENT, type AgentId } from '@shared/agents';
import type { Approval, ChatMessage } from '@shared/events';
import type { TaskStatus } from '@shared/tasks';
import { stopped } from './text';
import type { HarnessDeps } from './types';
import type { WaitingRoom } from './waiting-room';

export interface UserQuestion {
  agentId: AgentId;
  taskId?: string;
  text: string;
  options: string[];
  /** What the chat shows, when that should be shorter than the question itself. */
  chat?: string;
}

/** One request: how it talks to the chat, to the task board and to the user. */
export interface Run {
  requestId: string;
  /** The folder chosen when the request began. Choosing another one does not move running work. */
  projectDir: string;
  deps: HarnessDeps;
  signal: AbortSignal;
  stop(): void;
  nameOf(agentId: AgentId): string;
  say(from: ChatMessage['from'], text: string, more?: Pick<ChatMessage, 'taskId' | 'jobs'>): void;
  setStatus(taskId: string, status: TaskStatus): void;
  handOff(taskId: string, from: AgentId, to: AgentId, label: string, content: string): void;
  askUser(question: UserQuestion): Promise<string>;
  /** False when the user says no, or when the turn that asked ends or the request is stopped. */
  askApproval(approval: Omit<Approval, 'id'>, turnEnded: AbortSignal): Promise<boolean>;
}

export function createRun(
  requestId: string,
  projectDir: string,
  deps: HarnessDeps,
  controller: AbortController,
  waiting: WaitingRoom,
): Run {
  const { signal } = controller;
  const statuses = new Map<string, TaskStatus>();
  const onHold = new Map<string, { count: number; before: TaskStatus }>();

  const say: Run['say'] = (from, text, more) =>
    deps.emit({ type: 'message.added', message: { id: randomUUID(), requestId, from, text, ...more } });

  const setStatus: Run['setStatus'] = (taskId, status) => {
    statuses.set(taskId, status);
    deps.emit({ type: 'task.status', taskId, status });
  };

  /** Shows a task as waiting until the returned function has been called for everything it waits for. */
  function holdTask(taskId: string | undefined): () => void {
    if (!taskId) return () => undefined;
    const hold = onHold.get(taskId) ?? { count: 0, before: statuses.get(taskId) ?? 'working' };
    onHold.set(taskId, hold);
    if (hold.count++ === 0) setStatus(taskId, 'waiting');
    return () => {
      if (--hold.count > 0) return;
      onHold.delete(taskId);
      setStatus(taskId, hold.before);
    };
  }

  return {
    requestId,
    projectDir,
    deps,
    signal,
    stop: () => controller.abort(),
    nameOf: (agentId) => deps.getAgents().find((a) => a.profile.id === agentId)?.profile.name ?? agentId,
    say,
    setStatus,

    handOff(taskId, from, to, label, content) {
      deps.emit({ type: 'handoff.made', handoff: { id: randomUUID(), requestId, taskId, from, to, label, content } });
    },

    async askUser({ agentId, taskId, text, options, chat }) {
      if (signal.aborted) throw stopped();
      const id = randomUUID();
      // Waiting starts before the event, so an instant answer is not lost.
      const answer = waiting.questions.wait(id, signal);
      answer.catch(() => undefined);
      say(agentId, chat ?? text, { taskId });
      deps.emit({ type: 'question.asked', question: { id, requestId, taskId, agentId, text, options } });
      deps.emit({ type: 'agent.step', agentId, taskId, state: 'waiting', text: 'Waiting for your answer' });
      const release = holdTask(taskId);
      const value = await answer;
      release();
      deps.emit({ type: 'question.answered', questionId: id, answer: value });
      deps.emit({ type: 'agent.step', agentId, taskId, state: 'done', text: 'Got your answer' });
      say('you', value, { taskId });
      return value;
    },

    async askApproval(approval, turnEnded) {
      // An approval lives no longer than the turn that asked for it.
      const over = AbortSignal.any([signal, turnEnded]);
      if (over.aborted) return false;
      const id = randomUUID();
      const { taskId } = approval;
      const step = (state: 'waiting' | 'thinking', text: string) =>
        deps.emit({ type: 'agent.step', agentId: EXECUTOR_AGENT, taskId, state, text });
      const release = holdTask(taskId);
      // Closed the moment it is answered or given up, so nothing that happens later can be undone by it.
      const answer = waiting.approvals.wait(id, over, (approved = false) => {
        deps.emit({ type: 'approval.resolved', approvalId: id, approved });
        release();
      });
      answer.catch(() => undefined);
      deps.emit({ type: 'approval.requested', approval: { ...approval, id } });
      step('waiting', 'Waiting for your OK');
      try {
        const approved = await answer;
        if (!over.aborted) step('thinking', approved ? 'Going on' : 'Going on without it');
        return approved;
      } catch {
        return false;
      }
    },
  };
}
