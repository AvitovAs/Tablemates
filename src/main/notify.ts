import { type BrowserWindow, Notification } from 'electron';
import type { HarnessEvent } from '@shared/events';

/** Shows a Windows notification when something needs the user or has ended, and the window is not in front. */
export function notify(event: HarnessEvent, window: BrowserWindow | undefined, nameOf: (agentId: string) => string): void {
  const text = textFor(event, nameOf);
  if (!text || !window || window.isDestroyed() || window.isFocused() || !Notification.isSupported()) return;
  const notification = new Notification({ title: 'Tablemates', body: text });
  notification.on('click', () => {
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  notification.show();
}

function textFor(event: HarnessEvent, nameOf: (agentId: string) => string): string | undefined {
  switch (event.type) {
    case 'question.asked':
      return `${nameOf(event.question.agentId)} has a question for you.`;
    case 'approval.requested':
      return `Claude needs your OK: ${event.approval.title}`;
    case 'request.finished':
      return { done: 'The work is finished.', failed: 'The work stopped because something failed.', stopped: undefined }[event.outcome];
    default:
      return undefined;
  }
}
