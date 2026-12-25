import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { EXECUTOR_TOOLS } from '../../gate/policy';
import { warmUpProcessJobs } from '../../platform/process-job';
import { prepareWorkFolder } from '../../platform/work-folder';
import type { Connector, Executor, ExecutorTurn, Turn, TurnResult } from '../connector';
import { createSilenceWatch, SILENCE_LIMIT_MS, silentError } from '../silence-watch';
import { checkClaudeHealth } from './health';
import { createHelperTracker } from './helpers';
import { guardOptions } from './permission-options';
import { claudeProfile } from './profile';
import { runQuery } from './run-query';
import { describeToolUse } from './step-text';
import { ANSWER_TOOL, executorGuard, textOnlyGuard } from './tool-guard';

interface ClaudeOptions {
  workDir: string;
  /** How long a text turn may say nothing. */
  silenceMs?: number;
}

export function createClaudeConnector({ workDir, silenceMs = SILENCE_LIMIT_MS }: ClaudeOptions): Connector & Executor {
  // Every run needs the job keeper to be up before Claude gets its prompt.
  warmUpProcessJobs();
  return {
    profile: claudeProfile,
    hasTools: true,
    checkHealth: checkClaudeHealth,
    run: (turn) => runTextTurn(workDir, silenceMs, turn),
    execute: runExecutorTurn,
  };
}

/**
 * Text in, text out: no tools, in an empty folder. A turn that falls silent is stopped. Executor
 * turns are never stopped that way, because they may wait hours for an approval.
 */
async function runTextTurn(workDir: string, silenceMs: number, turn: Turn): Promise<TurnResult> {
  const folder = await prepareWorkFolder(workDir);
  const guard = textOnlyGuard((detail) => turn.onProgress({ kind: 'blocked', detail }));
  const watch = createSilenceWatch(silenceMs);
  try {
    const watched = { ...turn, signal: AbortSignal.any([turn.signal, watch.signal]) };
    return await runQuery(watched, { tools: [], cwd: folder.dir, ...guardOptions(guard) }, watch.heard);
  } catch (error) {
    if (watch.signal.aborted && !turn.signal.aborted) throw silentError(claudeProfile.name);
    throw error;
  } finally {
    watch.stop();
    await folder.release();
  }
}

/** The only place where an AI can touch the PC. Every tool call goes through turn.authorize. */
async function runExecutorTurn(turn: ExecutorTurn): Promise<TurnResult> {
  const helpers = createHelperTracker();
  const guard = executorGuard({
    authorize: turn.authorize,
    maxHelpers: turn.maxHelpers,
    runningHelpers: helpers.running,
    wantsSchema: turn.schema !== undefined,
  });

  const report = (message: SDKMessage) => {
    const change = helpers.handle(message);
    if (change) {
      if (change.toolUseId) guard.settled(change.toolUseId);
      turn.onProgress({ kind: 'helper', helper: change.helper });
    }
    // Helpers report through the list above, so only the main thread's tools become steps.
    if (message.type !== 'assistant' || message.parent_tool_use_id !== null) return;
    for (const block of message.message.content) {
      if (block.type !== 'tool_use' || block.name === ANSWER_TOOL) continue;
      turn.onProgress({ kind: 'step', text: describeToolUse(block.name, block.input, turn.projectDir) });
    }
  };

  const onCommand = (command: string, passed: boolean) => turn.onProgress({ kind: 'command', command, passed });
  return runQuery(turn, { tools: [...EXECUTOR_TOOLS], cwd: turn.projectDir, ...guardOptions(guard, onCommand) }, report);
}
