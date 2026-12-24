import type { AgentId, AgentInfo } from '@shared/agents';
import type { HarnessEvent } from '@shared/events';
import type { RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import type { Connector, Executor } from '../connectors/connector';
import type { CheckpointStore } from '../store/checkpoints';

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
  onLockBroken(agentId: AgentId, detail: string): void;
}

export interface Harness {
  /** Resolves once the request is accepted. The work goes on after that. */
  send(text: string): Promise<void>;
  stop(): Promise<void>;
  answerQuestion(id: string, answer: string): void;
  resolveApproval(id: string, approved: boolean): void;
  undo(checkpointId: string): Promise<void>;
  /** Call once at startup: closes requests that were left open when the app was closed. */
  recover(): void;
  /** Resolves when nothing is running. For tests. */
  idle(): Promise<void>;
}
