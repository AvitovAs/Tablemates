import type { AgentId, AgentInfo } from './agents';
import type { EventRecord } from './events';
import type { Settings, SettingsPatch } from './settings';

/** Everything the window can ask the main process to do. The preload script exposes it as window.harness. */
export interface HarnessApi {
  getSnapshot(): Promise<Snapshot>;

  send(text: string): Promise<void>;
  stop(): Promise<void>;
  answerQuestion(questionId: string, answer: string): Promise<void>;
  resolveApproval(approvalId: string, approved: boolean): Promise<void>;
  undo(checkpointId: string): Promise<void>;

  chooseProject(): Promise<void>;
  saveSettings(patch: SettingsPatch): Promise<void>;
  refreshAgents(): Promise<void>;
  runLockTest(agentId: AgentId): Promise<void>;
  addCustomAgent(agent: NewCustomAgent): Promise<void>;
  removeCustomAgent(agentId: AgentId): Promise<void>;

  /** Each returns a function that stops listening. */
  onEvent(listener: (record: EventRecord) => void): () => void;
  onSettings(listener: (settings: Settings) => void): () => void;
  onAgents(listener: (agents: AgentInfo[]) => void): () => void;
}

export interface Snapshot {
  records: EventRecord[];
  settings: Settings;
  agents: AgentInfo[];
  /** True when the app was started with pretend AIs. */
  demo: boolean;
}

export interface NewCustomAgent {
  name: string;
  baseUrl: string;
  model: string;
  /** Saved encrypted by Windows, never in the settings file. Leave empty for local models. */
  apiKey: string;
}

/** The names used on the wire. One list, so the preload script and the main process cannot drift apart. */
export const API_METHODS = [
  'getSnapshot',
  'send',
  'stop',
  'answerQuestion',
  'resolveApproval',
  'undo',
  'chooseProject',
  'saveSettings',
  'refreshAgents',
  'runLockTest',
  'addCustomAgent',
  'removeCustomAgent',
] as const satisfies readonly (keyof HarnessApi)[];

export const API_STREAMS = { onEvent: 'event', onSettings: 'settings', onAgents: 'agents' } as const;
