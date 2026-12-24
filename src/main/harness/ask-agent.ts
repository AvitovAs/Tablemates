import type { AgentCaller, Call } from './agent-caller';
import { withAnswers, type Exchange } from './prompts';
import { parseQuestion } from './protocol';
import type { Run } from './run';

/** One answer from one AI. When it ends with a question, the user answers and the turn is repeated. */
export type Ask = (call: Call) => Promise<string>;

const MAX_QUESTIONS = 5;

export function createAsk(run: Run, caller: AgentCaller): Ask {
  /** Kept for each task, so that later turns and a replacement AI know what was already decided. */
  const answered = new Map<string, Exchange[]>();

  return async (call) => {
    const exchanges = answered.get(call.taskId ?? '') ?? [];
    answered.set(call.taskId ?? '', exchanges);

    for (;;) {
      const { text } = await caller.call({ ...call, prompt: withAnswers(call.prompt, exchanges, MAX_QUESTIONS) });
      const question = parseQuestion(text);
      if (!question || exchanges.length >= MAX_QUESTIONS) return text;
      const { agentId, taskId } = call;
      const answer = await run.askUser({ agentId, taskId, text: question.text, options: question.options });
      exchanges.push({ name: run.nameOf(agentId), said: text, answer });
    }
  };
}
