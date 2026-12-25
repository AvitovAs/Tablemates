import type { AgentProfile } from '@shared/agents';
import { antigravityProfile } from '../antigravity/profile';
import { claudeProfile } from '../claude/profile';
import { codexProfile } from '../codex/profile';
import type { Connector, Executor, Turn, TurnResult } from '../connector';
import { DEMO_DRAFT, DEMO_QUESTION, DEMO_REPORT, DEMO_REVIEW, demoPlan } from './answers';
import { demoExecutor } from './demo-executor';
import { pause } from './pause';

const DEFAULT_DELAY_MS = 900;

/** Pretend AIs for `--demo` and for tests. No programs, no network and no files. */
export function createDemoTeam({ delayMs = DEFAULT_DELAY_MS } = {}): { connectors: Connector[]; executor: Executor } {
  const profiles = [claudeProfile, codexProfile, antigravityProfile];
  return {
    connectors: profiles.map((profile) => demoConnector(profile, delayMs)),
    executor: demoExecutor(delayMs),
  };
}

function demoConnector(profile: AgentProfile, delayMs: number): Connector {
  return {
    profile,
    // They really have no tools, so the lock test has nothing to see blocked.
    hasTools: false,
    checkHealth: async () => ({ state: 'ready', version: 'demo', detail: 'Pretend AI for the demo' }),
    run: (turn) => demoTurn(profile, turn, delayMs),
  };
}

async function demoTurn(profile: AgentProfile, turn: Turn, delayMs: number): Promise<TurnResult> {
  turn.onProgress({ kind: 'step', text: 'Thinking' });
  await pause(delayMs, turn.signal);
  if (profile.id === 'antigravity') {
    const helper = { id: 'demo-scout', name: 'Scout', state: 'unknown' as const, text: 'Status not reported' };
    turn.onProgress({ kind: 'helper', helper });
  }
  turn.onProgress({ kind: 'step', text: 'Writing the answer' });
  await pause(delayMs, turn.signal);

  const result = { tokens: 1200, costUsd: profile.id === claudeProfile.id ? 0.04 : undefined };
  // Only the Lead asks for a schema.
  if (turn.schema) {
    const plan = demoPlan(askedIn(turn.prompt));
    return { ...result, text: JSON.stringify(plan), structured: plan };
  }
  return { ...result, text: demoText(turn) };
}

/** The message, taken out of what the Lead was told. */
function askedIn(prompt: string): string {
  return /--- the user’s new message ---\n([^\n]*)/.exec(prompt)?.[1]?.trim() || 'A demo request';
}

function demoText({ system, prompt }: Turn): string {
  if (prompt.includes('Tell the user')) return DEMO_REPORT;
  if (`${system}\n${prompt}`.includes('VERDICT')) return DEMO_REVIEW;
  const asks = /\bquestion\b/i.test(prompt) && !prompt.includes('Answer from the user');
  return asks ? `${DEMO_DRAFT}\n\n${DEMO_QUESTION}` : DEMO_DRAFT;
}
