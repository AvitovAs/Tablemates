import { createContext, useContext } from 'react';
import type { AgentInfo } from '@shared/agents';
import type { ChatMessage } from '@shared/events';

export const AgentsContext = createContext<AgentInfo[]>([]);

export interface Who {
  name: string;
  color: string;
}

/** Returns a function that gives the name and colour of whoever an event speaks about. */
export function useWho(): (id: ChatMessage['from']) => Who {
  const agents = useContext(AgentsContext);
  return (id) => {
    if (id === 'you') return { name: 'You', color: 'var(--accent)' };
    if (id === 'harness') return { name: 'Tablemates', color: 'var(--ink-soft)' };
    // An AI that has since been removed can still appear in old histories.
    return agents.find((a) => a.profile.id === id)?.profile ?? { name: id, color: 'var(--unknown)' };
  };
}
