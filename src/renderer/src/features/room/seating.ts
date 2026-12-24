import { EXECUTOR_AGENT, type AgentId, type AgentInfo } from '@shared/agents';
import type { AgentState } from '@shared/events';
import type { SeatView } from '@shared/room-state';
import { ROLES } from '@shared/roles';
import type { Settings } from '@shared/settings';

/** How the seats are arranged and described. Nothing here decides who does the work. */

const NARROWEST_SEAT = 150;

/** Splits the seats into rows that fit the width, as evenly as possible. Claude sits in the middle of the first. */
export function tableRows(agents: AgentInfo[], width: number): { columns: number; rows: AgentInfo[][] } {
  const fits = Math.max(2, Math.floor(width / NARROWEST_SEAT));
  const columns = Math.max(1, Math.ceil(agents.length / Math.ceil(agents.length / fits)));

  const seats = agents.filter((a) => a.profile.id !== EXECUTOR_AGENT);
  const claude = agents.find((a) => a.profile.id === EXECUTOR_AGENT);
  if (claude) seats.splice(Math.floor((columns - 1) / 2), 0, claude);

  const rows: AgentInfo[][] = [];
  for (let start = 0; start < seats.length; start += columns) rows.push(seats.slice(start, start + columns));
  return { columns, rows };
}

/** A waiting helper makes the whole seat wait, so you cannot miss it. */
export function shownState(seat: SeatView): AgentState {
  return seat.helpers.some((h) => h.state === 'waiting') ? 'waiting' : seat.state;
}

export function sleepReason(agent: AgentInfo): string {
  return agent.health.state === 'ready' ? 'Lock test needed' : agent.health.detail;
}

export function rolesHeld(agentId: AgentId, roles: Settings['roles']): string {
  const on = ROLES.filter((r) => roles[r.id]?.enabled);
  const first = on.filter((r) => roles[r.id].agents[0] === agentId);
  if (first.length) return first.map((r) => r.name).join(', ');
  return on.some((r) => roles[r.id].agents.includes(agentId)) ? 'Backup' : 'No job yet';
}
