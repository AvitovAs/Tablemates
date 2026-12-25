import type { AgentCaller, Call } from './agent-caller';
import { withAnswers, type Exchange } from './prompts';
import { readProjectFiles } from './project-files';
import { parseFileRequest, parseQuestion } from './protocol';
import type { Run } from './run';

/** One answer from one AI. When it asks for files or ends with a question, it gets them and the turn is repeated. */
export type Ask = (call: Call) => Promise<string>;

const MAX_QUESTIONS = 5;
const MAX_FILE_REQUESTS = 3;

export function createAsk(run: Run, caller: AgentCaller): Ask {
  /** Kept for each task, so that later turns and a replacement AI know what was already decided. */
  const answered = new Map<string, Exchange[]>();

  return async (call) => {
    const { agentId, taskId } = call;
    const name = run.nameOf(agentId);
    const answers = answered.get(taskId ?? '') ?? [];
    answered.set(taskId ?? '', answers);
    // Only for this one answer: by the next turn the files can have changed.
    const files: Exchange[] = [];

    for (;;) {
      const last = answers.length >= MAX_QUESTIONS || files.length >= MAX_FILE_REQUESTS;
      const { text } = await caller.call({ ...call, prompt: withAnswers(call.prompt, [...answers, ...files], last) });
      if (last) return text;
      const wanted = call.mayAskForFiles ? parseFileRequest(text) : [];
      if (wanted.length) {
        files.push({ name, said: text, files: readProjectFiles(run.projectDir, wanted) });
        continue;
      }
      const question = parseQuestion(text);
      if (!question) return text;
      const answer = await run.askUser({ agentId, taskId, text: question.text, options: question.options });
      answers.push({ name, said: text, answer });
    }
  };
}
