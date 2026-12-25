import { comparePrompt } from '../prompts';
import { askAll, picked, type Mode } from './mode';

/** All answer on their own. When a later job builds on one of the answers, the user picks which. */
export const compare: Mode = async (work) => {
  const seats = [...Array(work.seats).keys()];
  const answers = [...(await askAll(work, seats, () => comparePrompt(work.context), 'Answering')).values()];
  answers.forEach(work.post);
  const [first, ...rest] = answers;
  if (!first) throw new Error('Nobody answered.');
  if (!rest.length) return first;

  const names = answers.map((a) => work.nameOf(a.agentId));
  const all = answers.map((a) => `${work.nameOf(a.agentId)}:\n${a.text}`).join('\n\n');
  if (!work.needed) return { agentId: first.agentId, text: all };

  const choice = await work.askUser(first.agentId, 'Which answer should we use?', names);
  // When the user wrote something else, every answer goes on together with what they said.
  return picked(work, answers, choice) ?? { agentId: first.agentId, text: `${all}\n\nThe user said: ${choice}` };
};
