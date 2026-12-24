import type { HarnessEvent } from '@shared/events';
import { TASK_STATUS_LABELS } from '@shared/tasks';
import type { RoomState } from '@shared/room-state';
import type { Who } from '../../app/agents-context';
import { formatTokens } from '../../ui/format';

/** One event in plain words. */
export function describeEvent(event: HarnessEvent, who: (id: string) => Who, room: RoomState): string {
  const name = (id: string) => who(id).name;
  const task = (id: string) => room.tasks.find((t) => t.id === id)?.title ?? 'a task';
  switch (event.type) {
    case 'request.started':
      return `Request started: ${event.title}`;
    case 'request.renamed':
      return `Request renamed to: ${event.title}`;
    case 'request.finished':
      return `Request ${event.outcome === 'done' ? 'finished' : event.outcome}`;
    case 'message.added':
      return `${name(event.message.from)} wrote in the chat`;
    case 'plan.made':
      return `The work was split into ${event.tasks.length} steps`;
    case 'task.status':
      return `${task(event.taskId)}: ${TASK_STATUS_LABELS[event.status].toLowerCase()}`;
    case 'task.reassigned':
      return `${task(event.taskId)} moved to ${event.agents.map(name).join(', ')}: ${event.reason}`;
    case 'agent.step':
      return `${name(event.agentId)}: ${event.text}`;
    case 'helper.changed':
      return `${name(event.agentId)}’s helper ${event.helper.name}: ${event.helper.text}`;
    case 'handoff.made':
      return `${name(event.handoff.from)} passed “${event.handoff.label}” to ${name(event.handoff.to)}`;
    case 'question.asked':
      return `${name(event.question.agentId)} asked: ${event.question.text}`;
    case 'question.answered':
      return `You answered: ${event.answer}`;
    case 'approval.requested':
      return `Your OK was asked for: ${event.approval.title}`;
    case 'approval.resolved':
      return event.approved ? 'You approved' : 'You said no';
    case 'checkpoint.made':
      return `Changed files: ${event.checkpoint.files.join(', ') || 'none'}`;
    case 'checkpoint.undone':
      return 'Changes were undone';
    case 'usage.added':
      return `${name(event.agentId)} used ${formatTokens(event.tokens)}`;
    default:
      return 'Something this version of the app does not know about';
  }
}
