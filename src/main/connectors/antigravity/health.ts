import type { AgentHealth } from '@shared/agents';
import { captureOutput, versionIn } from '../../platform/capture-output';
import { agyProgram } from './program';

const TIMEOUT_MS = 20_000;

export async function checkAgyHealth(): Promise<AgentHealth> {
  const program = agyProgram();
  if (!program) return { state: 'missing', detail: 'Antigravity is not installed. Install the `agy` program from Google.' };
  try {
    const version = versionIn((await captureOutput(program, ['--version'], TIMEOUT_MS)).stdout);
    // Listing the models works only when signed in, and uses none of the plan.
    const models = await captureOutput(program, ['models'], TIMEOUT_MS);
    if (models.code === 0 && models.stdout.trim()) return { state: 'ready', version, detail: 'Signed in' };
    return { state: 'signed-out', version, detail: 'Not signed in. Run `agy` in a terminal and sign in.' };
  } catch (error) {
    return { state: 'error', detail: `Antigravity could not be started: ${String(error)}` };
  }
}
