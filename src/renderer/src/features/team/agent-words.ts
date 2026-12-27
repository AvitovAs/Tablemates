import { EXECUTOR_AGENT, type AgentHealth, type AgentInfo } from '@shared/agents';
import { formatTime } from '../../ui/format';

const HEALTH_WORDS: Record<Exclude<AgentHealth['state'], 'ready'>, string> = {
  missing: 'Not installed',
  outdated: 'Too old',
  'signed-out': 'Signed out',
  error: 'Has a problem',
};

/** One line that says whether the AI can work, and what to do when it cannot. */
export function statusWords({ health, lockTest, canWork }: AgentInfo): string {
  if (canWork) return 'Ready';
  if (health.checking) return health.detail;
  if (health.state !== 'ready') return `${HEALTH_WORDS[health.state]}. ${health.detail}`;
  if (lockTest === 'testing') return 'Taking its safety test…';
  if (typeof lockTest !== 'object') return 'Needs its safety test';
  return lockTest.unsure ? `We could not test it, so it can’t join yet. ${lockTest.detail}` : `It can’t join: it could do more than send text. ${lockTest.detail}`;
}

export function lockTestWords({ lockTest, custom, profile }: AgentInfo): string {
  if (lockTest === 'not-needed') {
    if (profile.id === EXECUTOR_AGENT) return 'Not needed: this is the AI that works on your PC';
    return custom ? 'Not needed: it only receives and sends text' : 'Not needed: this is a pretend AI';
  }
  if (lockTest === 'testing') return 'Running now.';
  if (lockTest === 'not-tested') return 'Not tested yet. It gets no work until it passes.';
  const version = lockTest.version ? `, version ${lockTest.version}` : '';
  return `${lockTest.passed ? 'Passed' : lockTest.unsure ? 'Could not be tested' : 'Failed'} on ${formatTime(lockTest.at)}${version}. ${lockTest.detail}`;
}
