import type { HarnessEvent } from '@shared/events';

/** What is saved of an event. The content of a protected file, or a command about one, is shown on the approval card but never saved. */
export function historyCopy(event: HarnessEvent): HarnessEvent {
  if (event.type !== 'approval.requested' || !event.approval.secret) return event;
  return { ...event, approval: { ...event.approval, detail: '[The content is not saved, because it can hold secrets.]' } };
}
