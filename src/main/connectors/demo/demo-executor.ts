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
  await say('Editing src/example.ts');
  turn.onProgress({ kind: 'helper', helper: { ...helper, state: 'done', text: 'Done' } });
  await say('Installing a package');
  const { allowed } = await turn.authorize({ tool: 'Bash', input: { command: 'npm install dayjs' } });

  const answer = allowed ? 'You said yes to installing a package, but nothing ran.' : 'You said no to installing a package, so I went on without it.';
  return { text: `This is a demo: no files were changed. ${answer}`, tokens: 2400, costUsd: 0.09 };
}
