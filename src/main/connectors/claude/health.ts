import type { AgentHealth } from '@shared/agents';
import { captureOutput, versionIn } from '../../platform/capture-output';
import { asObject, parseJson } from '../json';
import { claudeEnv } from './env';
import { claudeProgram } from './program';

const TIMEOUT_MS = 20_000;

export async function checkClaudeHealth(): Promise<AgentHealth> {
  const program = claudeProgram();
  if (!program) return { state: 'missing', detail: 'Claude is not installed. Run `npm install` in the Tablemates folder.' };
  try {
    const env = claudeEnv();
    const version = versionIn((await captureOutput(program, ['--version'], TIMEOUT_MS, env)).stdout);
    const status = await captureOutput(program, ['auth', 'status'], TIMEOUT_MS, env);
    // The answer also holds the account's email and organisation: only this one field is read.
    const loggedIn = asObject(parseJson(status.stdout)).loggedIn;
    if (loggedIn === true) return { state: 'ready', version, detail: 'Signed in' };
    if (loggedIn === false) return { state: 'signed-out', version, detail: `Not signed in. Run "${program}" auth login` };
    return { state: 'error', version, detail: 'Claude did not say whether it is signed in' };
  } catch (error) {
    return { state: 'error', detail: `Claude could not be started: ${String(error)}` };
  }
}
