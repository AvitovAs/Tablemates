import { runProcess } from './run-process';

export interface Output {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

/** Runs a short question to a program, such as its version, and collects what it says. */
export async function captureOutput(program: string, args: string[], timeoutMs: number, env?: NodeJS.ProcessEnv): Promise<Output> {
  const signal = AbortSignal.timeout(timeoutMs);
  const stdout: string[] = [];
  const { code, stderrTail } = await runProcess({ program, args, env, signal, onStdoutLine: (line) => stdout.push(line) });
  return { code, stdout: stdout.join('\n'), stderr: stderrTail, timedOut: signal.aborted };
}

/** The first version number in a text such as "codex-cli 0.180.0". */
export function versionIn(text: string): string | undefined {
  return /\d+\.\d+\.\d+[\w.-]*/.exec(text)?.[0];
}

/** Whether version a came before version b. */
export function isOlder(a: string, b: string): boolean {
  return a.localeCompare(b, 'en', { numeric: true }) < 0;
}
