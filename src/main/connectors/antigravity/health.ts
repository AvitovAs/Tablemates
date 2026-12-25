import type { AgentHealth } from '@shared/agents';
import { captureOutput, versionIn } from '../../platform/capture-output';
import { notStarted } from '../start-problem';
import { agyProgram } from './program';

const TIMEOUT_MS = 20_000;

export async function checkAgyHealth(): Promise<AgentHealth> {
  const program = agyProgram();
  if (!program) return { state: 'missing', detail: 'Its program from Google is missing.' };
  try {
    const version = versionIn((await captureOutput(program, ['--version'], TIMEOUT_MS)).stdout);
    if (!version) return notStarted('Antigravity');
    // Listing the models works only when signed in, and uses none of the plan.
    const models = await captureOutput(program, ['models'], TIMEOUT_MS);
    if (models.code === 0 && models.stdout.trim()) return { state: 'ready', version, detail: 'Signed in' };
    return { state: 'signed-out', version, detail: 'Sign in to use it.' };
  } catch (error) {
    return notStarted('Antigravity', error);
  }
}
