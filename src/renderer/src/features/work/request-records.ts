import type { AgentId } from '@shared/agents';
import type { EventRecord } from '@shared/events';

/** Where one request's records start and end. One request runs at a time, so they are next to each other. */
export function requestRange(records: readonly EventRecord[], requestId: string): { start: number; end: number } {
  const start = records.findIndex((r) => r.event.type === 'request.started' && r.event.requestId === requestId);
  const next = records.findIndex((r, i) => i > start && r.event.type === 'request.started');
  return { start, end: next === -1 ? records.length : next };
}

/** The tokens each AI used in one request, the Lead's own turns included. */
export function requestTokens(records: readonly EventRecord[], requestId: string): Map<AgentId, number> {
  const { start, end } = requestRange(records, requestId);
  const used = new Map<AgentId, number>();
  for (const { event } of records.slice(start, end)) {
    if (event.type === 'usage.added') used.set(event.agentId, (used.get(event.agentId) ?? 0) + event.tokens);
  }
  return used;
}
