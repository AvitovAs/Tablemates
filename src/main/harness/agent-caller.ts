import type { AgentId } from '@shared/agents';
import { ConnectorError, type ConnectorErrorCode, type Progress, type Turn, type TurnResult } from '../connectors/connector';
import type { Run } from './run';
import { messageOf, stopped } from './text';
import { createTurnLimit, type TurnLimit } from './turn-limit';

export interface Call {
  agentId: AgentId;
  taskId?: string;
  /** What the seat shows while the AI works. */
  step: string;
  system: string;
  prompt: string;
  schema?: Record<string, unknown>;
  /** Hands the turn to the AI: a connector for text, the executor for work on the PC. */
  work(turn: Turn): Promise<TurnResult>;
}

/** Runs single AI turns and reports them: the seat, the helpers, the usage and what went wrong. */
export interface AgentCaller {
  call(call: Call): Promise<TurnResult>;
  /** For turns that only return text. */
  textWork(agentId: AgentId): Call['work'];
  canWork(agentId: AgentId): boolean;
  /** Why the AI cannot take a turn now, or undefined when it can. */
  whyNot(agentId: AgentId): ConnectorError | undefined;
  limit: TurnLimit;
}

/** After one of these, the AI is not asked again in this request. */
const BENCHING: readonly ConnectorErrorCode[] = ['limit', 'missing', 'signed-out', 'lock-broken'];

export function createAgentCaller(run: Run): AgentCaller {
  const { deps, signal } = run;
  const limit = createTurnLimit(run);
  const bench = new Map<AgentId, ConnectorError>();
  const queues = new Map<AgentId, Promise<unknown>>();

  /** One turn at a time for each AI, so its bubble always means one job. */
  function inTurn<T>(agentId: AgentId, job: () => Promise<T>): Promise<T> {
    const result = (queues.get(agentId) ?? Promise.resolve()).then(job);
    queues.set(agentId, result.catch(() => undefined));
    return result;
  }

  function whyNot(agentId: AgentId): ConnectorError | undefined {
    const info = deps.getAgents().find((a) => a.profile.id === agentId);
    if (info?.canWork) return bench.get(agentId);
    if (!info) return new ConnectorError('missing', `${agentId} has no seat at the table.`);
    const { state, detail } = info.health;
    if (state === 'ready') return new ConnectorError('failed', `${info.profile.name} has not passed its lock test.`);
    return new ConnectorError(state === 'error' ? 'failed' : state, detail);
  }

  function report(call: Call, progress: Progress): void {
    if (signal.aborted) return;
    const { agentId, taskId } = call;
    if (progress.kind === 'step') deps.emit({ type: 'agent.step', agentId, taskId, state: 'thinking', text: progress.text });
    if (progress.kind === 'helper') deps.emit({ type: 'helper.changed', agentId, helper: progress.helper });
  }

  function fail(call: Call, error: unknown): ConnectorError {
    const { agentId, taskId } = call;
    const failure =
      error instanceof ConnectorError
        ? error
        : new ConnectorError('failed', `${run.nameOf(agentId)} ran into a problem: ${messageOf(error)}`);
    if (failure.code === 'stopped' || signal.aborted) {
      run.stop();
      return stopped();
    }
    deps.emit({ type: 'agent.step', agentId, taskId, state: 'failed', text: 'Could not finish' });
    if (BENCHING.includes(failure.code)) bench.set(agentId, failure);
    if (failure.code === 'lock-broken') {
      deps.onLockBroken(agentId, failure.message);
      const name = run.nameOf(agentId);
      run.say('harness', `${name} broke its lock and was stopped. It gets no more work until it passes the lock test again.`);
    }
    return failure;
  }

  async function takeTurn(call: Call): Promise<TurnResult> {
    const { agentId, taskId, step, system, prompt, schema } = call;
    if (signal.aborted) throw stopped();
    const unusable = whyNot(agentId);
    if (unusable) throw unusable;
    await limit.take(taskId);
    deps.emit({ type: 'agent.step', agentId, taskId, state: 'thinking', text: step });
    try {
      const result = await call.work({
        system,
        prompt,
        schema,
        signal,
        maxCostUsd: deps.getSettings().limits.claudeUsdPerTurn,
        onProgress: (progress) => report(call, progress),
      });
      deps.emit({ type: 'usage.added', agentId, taskId, tokens: result.tokens, costUsd: result.costUsd });
      if (signal.aborted) throw stopped();
      deps.emit({ type: 'agent.step', agentId, taskId, state: 'done', text: 'Finished' });
      return result;
    } catch (error) {
      throw fail(call, error);
    }
  }

  return {
    call: (call) => inTurn(call.agentId, () => takeTurn(call)),
    textWork: (agentId) => (turn) => {
      const connector = deps.getConnector(agentId);
      if (!connector) throw new ConnectorError('missing', `${run.nameOf(agentId)} has no seat at the table.`);
      return orStopped(connector.run(turn), turn.signal);
    },
    canWork: (agentId) => !whyNot(agentId),
    whyNot,
    limit,
  };
}

/** A text turn cannot touch the PC, so Stop does not wait for an AI that is slow to notice. */
function orStopped<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(stopped());
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}
