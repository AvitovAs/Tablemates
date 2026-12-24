import { EXECUTOR_AGENT } from '@shared/agents';
import type { Run } from './run';
import { stopped } from './text';

/** Only a clear no ends the request: "ok" or "continue" must not throw away its work. */
const REFUSALS = ['no', 'לא', 'עצור', 'תעצור'];
const refuses = (answer: string) => /^stop\b/.test(answer) || REFUSALS.includes(answer.replace(/[.!\s]+$/, ''));

/** Counts AI turns in one request, so that a loop between AIs cannot use up a plan unnoticed. */
export interface TurnLimit {
  /** Waits for the user when the limit is reached. */
  take(taskId?: string): Promise<void>;
  isReached(): boolean;
}

export function createTurnLimit(run: Run): TurnLimit {
  let used = 0;
  let allowed = run.deps.getSettings().limits.turnsPerRequest;
  let asking: Promise<void> | undefined;

  async function askForMore(taskId?: string): Promise<void> {
    const answer = await run.askUser({
      agentId: EXECUTOR_AGENT,
      taskId,
      text: `This request has used ${used} AI turns, which is your limit. Should the AIs go on?`,
      options: ['Go on', 'Stop here'],
    });
    if (refuses(answer.trim().toLowerCase())) {
      run.stop();
      throw stopped();
    }
    allowed += run.deps.getSettings().limits.turnsPerRequest;
  }

  return {
    async take(taskId) {
      while (used >= allowed) {
        // Tasks running side by side share one question.
        asking ??= askForMore(taskId).finally(() => (asking = undefined));
        await asking;
      }
      used++;
    },
    isReached: () => used >= allowed,
  };
}
