import { createContext, useContext } from 'react';
import type { AgentInfo, AgentProfile } from '@shared/agents';
import type { ChatMessage } from '@shared/events';

export const AgentsContext = createContext<AgentInfo[]>([]);

export const useAgents = () => useContext(AgentsContext);

export interface Who {
  name: string;
  color: string;
  /** Missing for you, for the app itself and for an AI that was removed. */
  profile?: AgentProfile;
}

/** Returns a function that gives the name and colour of whoever an event speaks about. */
export function useWho(): (id: ChatMessage['from']) => Who {
  const agents = useContext(AgentsContext);
  return (id) => {
    if (id === 'you') return { name: 'You', color: 'var(--accent)' };
    if (id === 'harness') return { name: 'Tablemates', color: 'var(--ink-soft)' };
    // An AI that has since been removed can still appear in old histories.
    const profile = agents.find((a) => a.profile.id === id)?.profile;
    return profile ? { name: profile.name, color: profile.color, profile } : { name: id, color: 'var(--unknown)' };
  };
}
