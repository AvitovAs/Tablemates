import type { AgentHealth } from '@shared/agents';

/** Why a program did not start, in words that say what to do about it. */
export function startProblem(name: string, error?: unknown): string {
  const reason = error instanceof Error ? error.message : String(error ?? '');
  if (/\b(EPERM|EACCES|UNKNOWN)\b/.test(reason)) {
    return `Windows did not let ${name} start. Your antivirus may have blocked it: allow it there, then open Tablemates again.`;
  }
  if (/\bENOENT\b|Program not found/.test(reason)) {
    return `The program of ${name} is missing. Open Tablemates Setup in the Start menu to install it.`;
  }
  return `${name} did not start. Restart your PC, and if that does not help, install ${name} again.`;
}

export const notStarted = (name: string, error?: unknown): AgentHealth => ({ state: 'error', detail: startProblem(name, error) });
