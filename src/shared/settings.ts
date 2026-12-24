import type { AgentId, LockTestResult } from './agents';
import { ROLES, type RoleId } from './roles';

export interface RoleSetting {
  enabled: boolean;
  /** First choice, then fallbacks. */
  agents: AgentId[];
  instructions: string;
}

/** An AI the user added by hand. It is reached over a text API, so it has no tools at all. */
export interface CustomAgent {
  id: AgentId;
  name: string;
  /** An OpenAI-compatible address, such as http://localhost:11434/v1 for Ollama. */
  baseUrl: string;
  model: string;
  color: string;
}

export interface Limits {
  /** After this many rounds of fixes, the task stops and asks the user. */
  fixRounds: number;
  /** Rounds in a pair or round-table discussion. */
  discussionRounds: number;
  /** AI turns in one request, over all AIs. */
  turnsPerRequest: number;
  /** Claude stops a single turn when its estimated cost passes this. */
  claudeUsdPerTurn: number;
  /** Helper agents one AI may run at once. */
  helpers: number;
}

export interface Settings {
  projectDir: string | null;
  /** Goals and decisions that every AI receives. */
  brief: string;
  roles: Record<RoleId, RoleSetting>;
  lockTests: Record<AgentId, LockTestResult>;
  customAgents: CustomAgent[];
  limits: Limits;
}

export const DEFAULT_LIMITS: Limits = {
  fixRounds: 3,
  discussionRounds: 2,
  turnsPerRequest: 25,
  claudeUsdPerTurn: 3,
  helpers: 3,
};

export function defaultSettings(): Settings {
  const roles = Object.fromEntries(
    ROLES.map((r) => [r.id, { enabled: r.enabledByDefault, agents: [...r.defaultAgents], instructions: r.instructions }]),
  ) as Record<RoleId, RoleSetting>;
  return { projectDir: null, brief: '', roles, lockTests: {}, customAgents: [], limits: { ...DEFAULT_LIMITS } };
}

/** The parts of the settings the window may change. Lock results are left out on purpose. */
export type SettingsPatch = Partial<Pick<Settings, 'brief' | 'roles' | 'limits'>>;
