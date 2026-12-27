import type { AgentId, AgentInfo } from '@shared/agents';
import { seatOf, type RoomState, type SeatView } from '@shared/room-state';
import { ROLES } from '@shared/roles';
import type { Settings } from '@shared/settings';

/** How the seats are arranged and described. Nothing here decides who does the work. */

const NARROWEST_SEAT = 150;

/** Splits the seats into rows that fit the width, as evenly as possible. The Lead sits in the middle of the first. */
export function tableRows(agents: AgentInfo[], width: number, leadId: AgentId | undefined): { columns: number; rows: AgentInfo[][] } {
  const fits = Math.max(2, Math.floor(width / NARROWEST_SEAT));
  const columns = Math.max(1, Math.ceil(agents.length / Math.ceil(agents.length / fits)));

  const seats = agents.filter((a) => a.profile.id !== leadId);
  const lead = agents.find((a) => a.profile.id === leadId);
  if (lead) seats.splice(Math.floor((columns - 1) / 2), 0, lead);

  const rows: AgentInfo[][] = [];
  for (let start = 0; start < seats.length; start += columns) rows.push(seats.slice(start, start + columns));
  return { columns, rows };
}

/** What one seat shows. A turn that ended is only "Finished" when no job is left for that AI. */
export function shownSeat(room: RoomState, agentId: AgentId): SeatView {
  const seat = seatOf(room, agentId);
  // A waiting helper makes the whole seat wait, so you cannot miss it.
  if (seat.helpers.some((h) => h.state === 'waiting')) return { ...seat, state: 'waiting' };
  if (seat.state !== 'done') return seat;

  const request = room.requests.at(-1);
  const hasMore = room.tasks.some((t) => t.requestId === request?.id && t.agents.includes(agentId) && !t.finishedAt);
  if (hasMore) return { ...seat, state: 'idle', text: 'Next job is coming' };
  return request?.outcome === 'stopped' ? { ...seat, state: 'idle', text: 'Ready' } : seat;
}

export function sleepReason(agent: AgentInfo): string {
  if (agent.health.state !== 'ready') return agent.health.detail;
  return agent.lockTest === 'testing' ? 'Taking its safety test…' : 'Safety test needed';
}

const ASLEEP = { missing: 'Not installed', outdated: 'Too old', 'signed-out': 'Signed out', error: 'Not reachable' } as const;

/** The same in a few words. The Team screen says the rest. */
export function asleepWords(agent: AgentInfo): string {
  const { health } = agent;
  return health.state === 'ready' || health.checking ? sleepReason(agent) : ASLEEP[health.state];
}

export function rolesHeld(agentId: AgentId, roles: Settings['roles']): string {
  const on = ROLES.filter((r) => roles[r.id]?.enabled);
  const first = on.filter((r) => roles[r.id].agents[0] === agentId);
  if (first.length) return first.map((r) => r.name).join(', ');
  return on.some((r) => roles[r.id].agents.includes(agentId)) ? 'Backup' : 'No job yet';
}
