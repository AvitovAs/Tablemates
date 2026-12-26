import type { AgentId, AgentInfo } from '@shared/agents';
import type { ApprovalAnswer, HarnessEvent, Tried } from '@shared/events';
import type { RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import type { Connector, Executor } from '../connectors/connector';
import type { CheckpointStore } from '../store/checkpoints';

export interface PageResult {
  errors: string[];
  /** How many pixels it sticks out at the side on a phone. */
  phone?: number;
  /** What happened when the app used the page itself. */
  tried?: Tried;
}

/** Everything the harness needs, handed to it from outside. */
export interface HarnessDeps {
  /** Saves the event and sends it to the window. */
  emit(event: HarnessEvent): void;
  /** The current state, built from all events. */
  getRoom(): RoomState;
  getSettings(): Settings;
  getAgents(): AgentInfo[];
  getConnector(id: AgentId): Connector | undefined;
  /** Claude. */
  executor: Executor;
  checkpoints: CheckpointStore;
  /** Opens a web page of the project out of sight, and does the steps in it. Undefined when that proves nothing. */
  checkPage(projectDir: string, file: string, steps?: string[]): Promise<PageResult | undefined>;
  /** True for a picture that the user pasted. It can look like a change of Claude's. */
  wasPasted(projectDir: string, file: string): boolean;
  onLockBroken(agentId: AgentId, detail: string): void;
}

export interface Harness {
  /** Resolves once the request is accepted. The work goes on after that. */
  send(text: string): Promise<void>;
  stop(): Promise<void>;
  answerQuestion(id: string, answer: string): void;
  resolveApproval(id: string, answer: ApprovalAnswer): void;
  undo(taskId: string): Promise<void>;
  /** The lines that a task changed in one file, as a Git diff. */
  changedLines(taskId: string, file: string): Promise<string>;
  /** Call once at startup: closes requests that were left open when the app was closed. */
  recover(): void;
  /** Resolves when nothing is running. For tests. */
  idle(): Promise<void>;
}
