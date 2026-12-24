import type { EventRecord } from '@shared/events';

/** Where one request's records start and end. One request runs at a time, so they are next to each other. */
export function requestRange(records: readonly EventRecord[], requestId: string): { start: number; end: number } {
  const start = records.findIndex((r) => r.event.type === 'request.started' && r.event.requestId === requestId);
  const next = records.findIndex((r, i) => i > start && r.event.type === 'request.started');
  return { start, end: next === -1 ? records.length : next };
}
