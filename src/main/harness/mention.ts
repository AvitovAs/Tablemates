import { EXECUTOR_AGENT, type AgentId } from '@shared/agents';
import { ROLES } from '@shared/roles';
import type { Settings } from '@shared/settings';
import type { Task } from '@shared/tasks';
import { headline } from './text';

/** A message that starts with "@name" goes straight to that AI. */
export interface Mention {
  agentId: AgentId;
  /** The message without the name. */
  rest: string;
}

export function parseMention(message: string, seats: { id: AgentId; name: string }[]): Mention | null {
  const text = message.trim();
  if (!text.startsWith('@')) return null;
  const after = text.slice(1);
  const names = seats
    .flatMap((seat) => [seat.name, seat.id].map((name) => ({ name, agentId: seat.id })))
    // The longest first, so that "Claude Local" is not read as "Claude".
    .sort((a, b) => b.name.length - a.name.length);
  const match = names.find(({ name }) => {
    const next = after.charAt(name.length);
    return after.slice(0, name.length).toLowerCase() === name.toLowerCase() && !/[\p{L}\p{N}_-]/u.test(next);
  });
  if (!match) return null;
  return { agentId: match.agentId, rest: after.slice(match.name.length).replace(/^[\s,:]+/, '') };
}

/** The one task made for an AI that was called by name. */
export function mentionTask(mention: Mention, roles: Settings['roles'], requestId: string, id: string, projectFiles: string[]): Task {
  const active = ROLES.filter((r) => r.id !== 'lead' && roles[r.id].enabled);
  const held =
    active.find((r) => roles[r.id].agents[0] === mention.agentId) ?? active.find((r) => roles[r.id].agents.includes(mention.agentId));
  return {
    id,
    requestId,
    title: headline(mention.rest),
    instructions: mention.rest,
    role: mention.agentId === EXECUTOR_AGENT ? 'executor' : (held?.id ?? 'coder'),
    agents: [mention.agentId],
    mode: 'solo',
    direct: true,
    dependsOn: [],
    files: projectFiles.filter((path) => names(mention.rest, path)),
  };
}

/** True when the message names the file, as "src/app.ts" or as "app.ts". */
function names(message: string, path: string): boolean {
  const words = message.replaceAll('\\', '/').split(/[\s`'"(),]+/).map((word) => word.replace(/^\.\/|[.:;!?]+$/g, ''));
  return words.some((word) => word.includes('.') && (path === word || path.endsWith(`/${word}`)));
}
