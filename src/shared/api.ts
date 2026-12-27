import type { AgentId, AgentInfo } from './agents';
import type { ApprovalAnswer, EventRecord } from './events';
import type { Settings, SettingsPatch } from './settings';

/** Everything the window can ask the main process to do. The preload script exposes it as window.harness. */
export interface HarnessApi {
  getSnapshot(): Promise<Snapshot>;

  send(text: string): Promise<void>;
  stop(): Promise<void>;
  answerQuestion(questionId: string, answer: string): Promise<void>;
  resolveApproval(approvalId: string, answer: ApprovalAnswer): Promise<void>;
  /** Takes back everything one task changed. */
  undo(taskId: string): Promise<void>;

  /** Opens a recent project, or asks for a folder when none is given. */
  chooseProject(recent?: string): Promise<void>;
  /** Makes an empty folder in Documents and opens it as the project. */
  createProject(): Promise<void>;
  /** Saves a pasted PNG or JPEG in the open project, and returns its name there. Refused when `projectDir` is no longer open. */
  savePicture(projectDir: string, data: Uint8Array): Promise<string>;
  /** Shows the open project in File Explorer. */
  showProject(): Promise<void>;
  /** Opens a web page that a task made, in the browser. */
  openResult(taskId: string, file: string): Promise<void>;
  /** What a web page that a task made looks like, as a data URL. Empty when no picture could be taken. */
  pagePicture(taskId: string, file: string): Promise<string>;
  /** The lines that a task changed in one file, as Git shows them. */
  changedLines(taskId: string, file: string): Promise<string>;
  saveSettings(patch: SettingsPatch): Promise<void>;
  /** Opens the setup, which installs missing programs and opens the sign-ins. */
  openSetup(): Promise<void>;
  runLockTest(agentId: AgentId): Promise<void>;
  addCustomAgent(agent: NewCustomAgent): Promise<void>;
  /** An empty key leaves the saved one as it is. */
  updateCustomAgent(agentId: AgentId, agent: NewCustomAgent): Promise<void>;
  removeCustomAgent(agentId: AgentId): Promise<void>;

  /** Each returns a function that stops listening. */
  onEvent(listener: (record: EventRecord) => void): () => void;
  onSettings(listener: (settings: Settings) => void): () => void;
  onAgents(listener: (agents: AgentInfo[]) => void): () => void;
}

interface Snapshot {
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
  'createProject',
  'savePicture',
  'showProject',
  'openResult',
  'pagePicture',
  'changedLines',
  'saveSettings',
  'openSetup',
  'runLockTest',
  'addCustomAgent',
  'updateCustomAgent',
  'removeCustomAgent',
] as const satisfies readonly (keyof HarnessApi)[];

export const API_STREAMS = { onEvent: 'event', onSettings: 'settings', onAgents: 'agents' } as const;
