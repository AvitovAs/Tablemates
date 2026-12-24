import type { AgentId } from '@shared/agents';
import { ConnectorError } from '../../connectors/connector';

/** How the AIs on one task work together. To add a mode, add a file here and list it in index.ts. */

export interface Answer {
  agentId: AgentId;
  text: string;
}

export interface ModeWork {
  /** The task, with everything the AI needs to know about it. */
  context: string;
  /** How many AIs are on the task. They are called by their number, the first being 0. */
  seats: number;
  rounds: number;
  ask(seat: number, prompt: string, step: string): Promise<Answer>;
  /** Shows a contribution in the chat. */
  post(answer: Answer): void;
  /** `question` is the full card; `chat` is the short line in the chat. */
  askUser(agentId: AgentId, question: string, options: string[], chat: string): Promise<string>;
  nameOf(agentId: AgentId): string;
}

export type Mode = (work: ModeWork) => Promise<Answer>;

/** Asks several AIs side by side. One that fails drops out, unless all of them do. */
export async function askAll(
  work: ModeWork,
  seats: number[],
  prompt: (seat: number) => string,
  step: string,
): Promise<Map<number, Answer>> {
  const results = await Promise.allSettled(seats.map((seat) => work.ask(seat, prompt(seat), step)));
  const answers = new Map<number, Answer>();
  const errors: unknown[] = [];
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') answers.set(seats[i] ?? 0, result.value);
    else errors.push(result.reason);
  });
  const stop = errors.find((e) => e instanceof ConnectorError && e.code === 'stopped');
  if (stop) throw stop;
  if (!answers.size) throw errors[0];
  return answers;
}

/** The answer whose author the user named, if the user named one. */
export function picked(work: ModeWork, answers: Answer[], choice: string): Answer | undefined {
  const wanted = choice.trim().toLowerCase();
  return answers.find((a) => work.nameOf(a.agentId).toLowerCase() === wanted);
}

/** Each answer's beginning, for a question card. */
export function overview(work: ModeWork, answers: Answer[]): string {
  return answers
    .map((a) => `${work.nameOf(a.agentId)}: ${a.text.length > 300 ? `${a.text.slice(0, 300).trim()}…` : a.text}`)
    .join('\n\n');
}
