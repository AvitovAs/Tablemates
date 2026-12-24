import type { AgentHealth } from '@shared/agents';
import { captureOutput, versionIn } from '../../platform/capture-output';
import { codexProgram } from './program';

const TIMEOUT_MS = 20_000;

export async function checkCodexHealth(): Promise<AgentHealth> {
  const program = codexProgram();
  if (!program) return { state: 'missing', detail: 'Codex is not installed. Run `npm install` in the Tablemates folder.' };
  try {
    const version = versionIn((await captureOutput(program, ['--version'], TIMEOUT_MS)).stdout);
    const status = await captureOutput(program, ['login', 'status'], TIMEOUT_MS);
    const said = `${status.stdout}\n${status.stderr}`;
    if (status.code === 0 && /logged in/i.test(said) && !/not logged in/i.test(said)) {
      return { state: 'ready', version, detail: 'Signed in' };
    }
    if (status.timedOut) return { state: 'error', version, detail: 'Codex did not answer in time' };
    return { state: 'signed-out', version, detail: 'Not signed in. Run `npx codex login` in the Tablemates folder.' };
  } catch (error) {
    return { state: 'error', detail: `Codex could not be started: ${String(error)}` };
  }
}
