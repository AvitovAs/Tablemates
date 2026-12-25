import type { AgentHealth } from '@shared/agents';
import { captureOutput, versionIn } from '../../platform/capture-output';
import { notStarted } from '../start-problem';
import { codexProgram } from './program';

const TIMEOUT_MS = 20_000;

export async function checkCodexHealth(): Promise<AgentHealth> {
  const program = codexProgram();
  if (!program) return { state: 'missing', detail: 'Part of Tablemates is missing. Install it again.' };
  try {
    const version = versionIn((await captureOutput(program, ['--version'], TIMEOUT_MS)).stdout);
    if (!version) return notStarted('Codex');
    const status = await captureOutput(program, ['login', 'status'], TIMEOUT_MS);
    const said = `${status.stdout}\n${status.stderr}`;
    if (status.code === 0 && /logged in/i.test(said) && !/not logged in/i.test(said)) {
      return { state: 'ready', version, detail: 'Signed in' };
    }
    if (status.timedOut) return { state: 'error', version, detail: 'Codex did not answer in time. Come back to this window in a minute to try again.' };
    return { state: 'signed-out', version, detail: 'Sign in to use it.' };
  } catch (error) {
    return notStarted('Codex', error);
  }
}
