import type { AgentHealth } from '@shared/agents';
import { captureOutput, isOlder, versionIn } from '../../platform/capture-output';
import { asObject, parseJson } from '../json';
import { claudeEnv } from './env';
import { notStarted } from '../start-problem';
import { claudeProgram } from './program';

const TIMEOUT_MS = 20_000;
// The oldest version the app was tried with. An older one may ignore a setting that keeps files private.
const OLDEST = '2.1.339';

export async function checkClaudeHealth(): Promise<AgentHealth> {
  const program = claudeProgram();
  if (!program) return { state: 'missing', detail: 'Its program from Anthropic is missing.' };
  try {
    const env = claudeEnv();
    const version = versionIn((await captureOutput(program, ['--version'], TIMEOUT_MS, env)).stdout);
    if (!version) return notStarted('Claude');
    if (isOlder(version, OLDEST)) return { state: 'outdated', version, detail: 'Tablemates needs a newer Claude Code.' };
    const status = await captureOutput(program, ['auth', 'status'], TIMEOUT_MS, env);
    // The answer also holds the account's email and organisation: only this one field is read.
    const loggedIn = asObject(parseJson(status.stdout)).loggedIn;
    if (loggedIn === true) return { state: 'ready', version, detail: 'Signed in' };
    if (loggedIn === false) return { state: 'signed-out', version, detail: 'Sign in to use it.' };
    return { state: 'error', version, detail: 'Claude did not say whether it is signed in. Come back to this window in a minute to try again.' };
  } catch (error) {
    return notStarted('Claude', error);
  }
}
