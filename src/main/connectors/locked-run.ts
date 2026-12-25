import { runProcess, type ProcessExit } from '../platform/run-process';
import { ConnectorError, stoppedError, type Turn, type TurnResult } from './connector';
import { errorFromMessage } from './errors';
import { startProblem } from './start-problem';
import { parseJson } from './json';
import type { ParsedLine } from './parsed-line';
import { createSilenceWatch, SILENCE_LIMIT_MS, silentError } from './silence-watch';
import { createTranscript } from './transcript';

interface LockedRun {
  /** The AI's name, for error messages. */
  name: string;
  program: string;
  args: string[];
  cwd: string;
  stdin: string;
  turn: Turn;
  parseStdout(line: string): ParsedLine[];
  parseStderr?(line: string): ParsedLine[];
  /** How long the program may write no line at all. */
  silenceMs?: number;
}

/** One turn of a locked program. It is watched, and ended at once if a tool ever works or it falls silent. */
export async function runLocked(run: LockedRun): Promise<TurnResult> {
  const { turn } = run;
  if (turn.signal.aborted) throw stoppedError();

  const transcript = createTranscript(turn.onProgress);
  const kill = new AbortController();
  const watch = createSilenceWatch(run.silenceMs ?? SILENCE_LIMIT_MS);
  const read = (parse?: (line: string) => ParsedLine[]) => (line: string) => {
    watch.heard();
    parse?.(line).forEach(transcript.add);
    if (transcript.breach) kill.abort();
  };

  const exit = await start(run, {
    signal: AbortSignal.any([turn.signal, kill.signal, watch.signal]),
    onStdoutLine: read(run.parseStdout),
    onStderrLine: read(run.parseStderr),
  }).finally(watch.stop);

  if (transcript.breach) {
    throw new ConnectorError('lock-broken', `${run.name} used a tool it must not have: ${transcript.breach}`);
  }
  if (turn.signal.aborted) throw stoppedError();
  // A program that answered and then hung has still answered.
  if (watch.signal.aborted && !transcript.completed) throw silentError(run.name);
  if (!transcript.completed) {
    const reason = transcript.failure ?? (exit.stderrTail.trim() || `it ended with code ${exit.code}`);
    throw errorFromMessage(`${run.name} did not finish: ${reason}`);
  }

  const text = transcript.text();
  const structured = transcript.structured() ?? (turn.schema ? parseJson(text) : undefined);
  if (turn.schema && structured === undefined) {
    throw new ConnectorError('failed', `${run.name} did not answer in the requested format`);
  }
  if (!text && structured === undefined) throw new ConnectorError('failed', `${run.name} gave no answer`);
  return { text: text || JSON.stringify(structured), structured, tokens: transcript.tokens };
}

type Listeners = Pick<Parameters<typeof runProcess>[0], 'signal' | 'onStdoutLine' | 'onStderrLine'>;

async function start(run: LockedRun, listeners: Listeners): Promise<ProcessExit> {
  const { program, args, cwd, stdin } = run;
  try {
    return await runProcess({ program, args, cwd, stdin, ...listeners });
  } catch (error) {
    const { code, syscall } = error as NodeJS.ErrnoException;
    if (!syscall?.startsWith('spawn')) throw error;
    throw new ConnectorError(code === 'ENOENT' ? 'missing' : 'failed', startProblem(run.name, error));
  }
}
