import type { AgentHealth, AgentProfile } from '@shared/agents';
import type { Helper } from '@shared/events';
import type { Authorize } from '../gate/gate';

/**
 * The plug every AI fits into. A connector turns text into text and reports progress on the way.
 * It has no way to say "let this AI run something": that is a separate interface, Executor, below.
 */
export interface Connector {
  readonly profile: AgentProfile;
  /** True when the program has tools of its own, so the lock test must see at least one attempt blocked. */
  readonly hasTools: boolean;
  /** Is the program installed and signed in? Must not use up the user's plan. */
  checkHealth(): Promise<AgentHealth>;
  /** Runs one turn. Throws ConnectorError when it cannot finish. */
  run(turn: Turn): Promise<TurnResult>;
}

/** Claude alone implements this. The harness holds exactly one, and no setting can swap it. */
export interface Executor {
  execute(turn: ExecutorTurn): Promise<TurnResult>;
}

export interface Turn {
  /** Standing instructions: the role, the house rules and the project's notes. */
  system: string;
  prompt: string;
  signal: AbortSignal;
  onProgress(progress: Progress): void;
  /** Ask for an answer that fits this JSON schema, returned in `structured`. */
  schema?: Record<string, unknown>;
  /** Stop the turn when its estimated cost passes this. Ignored by AIs that do not report a cost. */
  maxCostUsd?: number;
  /** The model the user chose for this AI. Missing means the program's own choice. */
  model?: string;
}

export interface ExecutorTurn extends Turn {
  projectDir: string;
  /** Asks the execution gate about one tool call. Every call must go through it. */
  authorize: Authorize;
  maxHelpers: number;
}

export type Progress =
  /** What the AI is doing now, in a few words. */
  | { kind: 'step'; text: string }
  | { kind: 'helper'; helper: Helper }
  /** A command that was run, and whether it succeeded. */
  | { kind: 'command'; command: string; passed: boolean }
  /** The AI tried to use a tool and was blocked. Used by the lock test. */
  | { kind: 'blocked'; detail: string };

export interface TurnResult {
  text: string;
  structured?: unknown;
  tokens: number;
  costUsd?: number;
}

export type ConnectorErrorCode =
  | 'missing'
  | 'signed-out'
  | 'limit'
  | 'stopped'
  /** A locked AI managed to use a tool. It loses its seat until it passes the lock test again. */
  | 'lock-broken'
  | 'failed';

export class ConnectorError extends Error {
  constructor(
    readonly code: ConnectorErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ConnectorError';
  }
}

export function stoppedError(): ConnectorError {
  return new ConnectorError('stopped', 'Stopped');
}
