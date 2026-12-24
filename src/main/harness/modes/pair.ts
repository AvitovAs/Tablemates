import { critiquePrompt, revisePrompt } from '../prompts';
import { parseAgreed } from '../protocol';
import type { Mode } from './mode';

/** One drafts, another criticises, the first revises, until the critic agrees or the rounds run out. */
export const pair: Mode = async (work) => {
  let draft = await work.ask(0, work.context, 'Writing a draft');
  work.post(draft);
  for (let round = 0; round < work.rounds; round++) {
    const prompt = critiquePrompt(work.context, work.nameOf(draft.agentId), draft.text);
    const critique = await work.ask(1, prompt, 'Criticising the draft');
    work.post(critique);
    if (parseAgreed(critique.text)) break;
    draft = await work.ask(0, revisePrompt(work.context, draft.text, critique.text), 'Revising');
    work.post(draft);
  }
  return draft;
};
