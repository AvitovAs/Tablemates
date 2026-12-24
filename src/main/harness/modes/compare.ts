import { askAll, overview, picked, type Mode } from './mode';

/** All answer on their own, then the user picks. */
export const compare: Mode = async (work) => {
  const seats = [...Array(work.seats).keys()];
  const answers = [...(await askAll(work, seats, () => work.context, 'Answering')).values()];
  answers.forEach(work.post);
  const [first, ...rest] = answers;
  if (!first) throw new Error('Nobody answered.');
  if (!rest.length) return first;

  const question = 'Which answer should we use?';
  const names = answers.map((a) => work.nameOf(a.agentId));
  const choice = await work.askUser(first.agentId, `${question}\n\n${overview(work, answers)}`, names, question);
  const chosen = picked(work, answers, choice);
  if (chosen) return chosen;
  // The user wrote something else, so every answer goes on together with what they said.
  const all = answers.map((a) => `${work.nameOf(a.agentId)}:\n${a.text}`).join('\n\n');
  return { agentId: first.agentId, text: `${all}\n\nThe user said: ${choice}` };
};
