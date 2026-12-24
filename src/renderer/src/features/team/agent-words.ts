import { EXECUTOR_AGENT, type AgentHealth, type AgentInfo } from '@shared/agents';
import { formatTime } from '../../ui/format';

export const HEALTH_WORDS: Record<AgentHealth['state'], string> = {
  ready: 'Ready',
  missing: 'Not installed',
  'signed-out': 'Signed out',
  error: 'Has a problem',
};

export function lockTestWords({ lockTest, custom, profile }: AgentInfo): string {
  if (lockTest === 'not-needed') {
    if (profile.id === EXECUTOR_AGENT) return 'Not needed: this is the AI that works on your PC';
    return custom ? 'Not needed: it only receives and sends text' : 'Not needed: this is a pretend AI';
  }
  if (lockTest === 'not-tested') return 'Not tested yet. It gets no work until it passes.';
  const version = lockTest.version ? `, version ${lockTest.version}` : '';
  return `${lockTest.passed ? 'Passed' : 'Failed'} on ${formatTime(lockTest.at)}${version}. ${lockTest.detail}`;
}
