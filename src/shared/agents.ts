/** Who can sit at the table. An agent is one AI; its connector lives in src/main/connectors. */

export type AgentId = string;

/** The one AI that may ever touch this PC. Nothing in the settings can change this. */
export const EXECUTOR_AGENT: AgentId = 'claude';

export type CharacterShape = 'cloud' | 'hexagon' | 'bell' | 'blob';

/** How an agent looks and what it is called. Plain data, so any screen can draw it. */
export interface AgentProfile {
  id: AgentId;
  name: string;
  vendor: string;
  /** One steady colour, used for this agent on every screen. */
  color: string;
  /** Stands in for the company symbol. */
  letter: string;
  shape: CharacterShape;
}

/** Whether the agent's program is installed and signed in on this PC. */
export interface AgentHealth {
  state: 'ready' | 'missing' | 'outdated' | 'signed-out' | 'error';
  version?: string;
  /** Plain-English explanation, including what to do when the state is not 'ready'. */
  detail: string;
  /** Not looked at yet, so the state means nothing. */
  checking?: true;
}

/** The result of asking an agent to break the rules and checking that it could not. */
export interface LockTestResult {
  passed: boolean;
  /** ISO time. */
  at: string;
  /** The program version that was tested. A new version must be tested again. */
  version?: string;
  /** True when the test could not show either way, so the lock may well be fine. */
  unsure?: boolean;
  /** The chosen model that was tested. Missing for the program's own choice. */
  model?: string;
  detail: string;
}

/** Everything the screens need to know about one seat at the table. */
export interface AgentInfo {
  profile: AgentProfile;
  health: AgentHealth;
  /** Claude is the executor, so it has no lock to test. */
  lockTest: LockTestResult | 'not-needed' | 'not-tested' | 'testing';
  /** True when the agent may be given work: healthy, and its lock test passed. */
  canWork: boolean;
  /** True for AIs the user added on the Team screen. */
  custom: boolean;
}
