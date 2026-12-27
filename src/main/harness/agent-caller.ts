import type { AgentId } from '@shared/agents';
import { ConnectorError, stoppedError, type ConnectorErrorCode, type Progress, type Turn, type TurnResult } from '../connectors/connector';
import { isCheck } from '../gate/policy';
import type { Run } from './run';
import { messageOf } from './text';
import { createTurnLimit, type TurnLimit } from './turn-limit';

export interface Call {
  agentId: AgentId;
  taskId?: string;
  /** What the seat shows while the AI works. */
  step: string;
  system: string;
  prompt: string;
  schema?: Record<string, unknown>;
  /** An AI without tools can ask for project files. */
  mayAskForFiles?: boolean;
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
    if (state === 'ready') return new ConnectorError('failed', `${info.profile.name} has not passed its safety test.`);
    return new ConnectorError(state === 'error' ? 'failed' : state === 'outdated' ? 'missing' : state, detail);
  }

  function report(call: Call, progress: Progress): void {
    if (signal.aborted) return;
    const { agentId, taskId } = call;
    if (progress.kind === 'step') deps.emit({ type: 'agent.step', agentId, taskId, state: 'thinking', text: progress.text });
    if (progress.kind === 'command' && taskId && isCheck(progress.command)) {
      deps.emit({ type: 'check.run', taskId, command: progress.command, passed: progress.passed });
    }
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
      return stoppedError();
    }
    deps.emit({ type: 'agent.step', agentId, taskId, state: 'failed', text: 'Could not finish' });
    if (BENCHING.includes(failure.code)) bench.set(agentId, failure);
    if (failure.code === 'lock-broken') {
      deps.onLockBroken(agentId, failure.message);
      const name = run.nameOf(agentId);
      run.say('harness', `${name} broke its lock and was stopped. It gets no more work until it passes the safety test again.`);
    }
    return failure;
  }

  async function takeTurn(call: Call): Promise<TurnResult> {
    const { agentId, taskId, step, system, prompt, schema } = call;
    if (signal.aborted) throw stoppedError();
    const ensureUsable = () => {
      const problem = whyNot(agentId);
      if (problem) throw problem;
    };
    ensureUsable();
    await limit.take(taskId);
    // That may have waited for the user, who can change the model meanwhile.
    ensureUsable();
    const model = deps.getSettings().models[agentId];
    deps.emit({ type: 'agent.step', agentId, taskId, state: 'thinking', text: step });
    try {
      const result = await call.work({
        system,
        prompt,
        schema,
        signal,
        model,
        maxCostUsd: deps.getSettings().limits.claudeUsdPerTurn,
        onProgress: (progress) => report(call, progress),
      });
      deps.emit({ type: 'usage.added', agentId, taskId, tokens: result.tokens, costUsd: result.costUsd, ...(model ? { model } : {}) });
      if (signal.aborted) throw stoppedError();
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
    const abort = () => reject(stoppedError());
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}
