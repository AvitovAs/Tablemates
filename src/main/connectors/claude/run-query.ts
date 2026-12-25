import { query, type Options, type SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { sep } from 'node:path';
import { ConnectorError, stoppedError, type Turn, type TurnResult } from '../connector';
import { errorFromMessage } from '../errors';
import { startProblem } from '../start-problem';
import { claudeEnv } from './env';
import { problemIn, readResult } from './outcome';
import { stoppableProcess } from './process-tree';
import { claudeProgram } from './program';

/** Runs one Claude turn. `extra` adds what differs between a text turn and an executor turn. */
export async function runQuery(turn: Turn, extra: Options, onMessage: (message: SDKMessage) => void): Promise<TurnResult> {
  if (turn.signal.aborted) throw stoppedError();

  const program = claudeProgram();
  const tree = stoppableProcess(turn.signal);
  const options: Options = {
    // Nothing from the user's own Claude setup: no settings files, hooks, servers or saved sessions.
    settingSources: [],
    strictMcpConfig: true,
    mcpServers: {},
    persistSession: false,
    systemPrompt: turn.system,
    maxBudgetUsd: turn.maxCostUsd,
    model: turn.model,
    env: claudeEnv(),
    // Only the packaged app needs the path: otherwise the SDK finds its program itself.
    pathToClaudeCodeExecutable: program?.includes(`app.asar.unpacked${sep}`) ? program : undefined,
    outputFormat: turn.schema ? { type: 'json_schema', schema: turn.schema } : undefined,
    ...tree.options,
    ...extra,
  };

  let problem: ConnectorError | undefined;
  let result: TurnResult | undefined;
  try {
    for await (const message of query({ prompt: turn.prompt, options })) {
      problem = problemIn(message) ?? problem;
      onMessage(message);
      if (message.type === 'result') result = readResult(message, problem);
    }
  } catch (error) {
    if (turn.signal.aborted) throw stoppedError();
    if (error instanceof ConnectorError) throw error;
    if (tree.startError()) throw new ConnectorError('failed', startProblem('Claude', tree.startError()));
    // The SDK may also throw after an error result: the reason seen earlier says more.
    if (!result) throw problem ?? errorFromMessage(`Claude failed: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    // The harness looks at the project right after this turn, so nothing of it may still run.
    await tree.release();
  }

  if (turn.signal.aborted) throw stoppedError();
  if (!result) throw problem ?? new ConnectorError('failed', 'Claude ended without an answer');
  return result;
}
