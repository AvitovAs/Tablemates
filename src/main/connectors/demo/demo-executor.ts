import type { Helper } from '@shared/events';
import type { Executor, ExecutorTurn, TurnResult } from '../connector';
import { pause } from './pause';

/** Acts like Claude applying a change, so an approval card appears. It runs nothing. */
export function demoExecutor(delayMs: number): Executor {
  return { execute: (turn) => demoExecute(turn, delayMs) };
}

async function demoExecute(turn: ExecutorTurn, delayMs: number): Promise<TurnResult> {
  const say = async (text: string) => {
    turn.onProgress({ kind: 'step', text });
    await pause(delayMs, turn.signal);
  };
  const helper: Helper = { id: 'demo-tester', name: 'Test runner', state: 'thinking', text: 'Running the tests' };

  await say('Reading src/app.ts');
  turn.onProgress({ kind: 'helper', helper });
  await say('Editing src/sign-in.ts');
  turn.onProgress({ kind: 'helper', helper: { ...helper, state: 'done', text: 'Done' } });
  await say('Running npm publish');
  const { allowed } = await turn.authorize({ tool: 'Bash', input: { command: 'npm publish' } });

  const release = allowed ? 'You said yes to the release (this is a demo, so nothing ran).' : 'You said no, so I did not release it.';
  return { text: `This is a demo: no files were changed. ${release}`, tokens: 2400, costUsd: 0.09 };
}
