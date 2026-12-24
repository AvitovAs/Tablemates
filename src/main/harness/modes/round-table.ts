import { discussPrompt, jointPrompt, material, positionPrompt } from '../prompts';
import { parseAgreed } from '../protocol';
import { clip } from '../text';
import { askAll, overview, picked, type Answer, type Mode, type ModeWork } from './mode';

/** All give a position, discuss until they agree or the rounds run out, and one writes the answer. */
export const roundTable: Mode = async (work) => {
  const seats = [...Array(work.seats).keys()];
  let latest = await askAll(work, seats, () => positionPrompt(work.context), 'Forming a view');
  latest.forEach(work.post);
  let agreed = latest.size < 2;

  for (let round = 0; round < work.rounds && !agreed; round++) {
    const before = latest;
    const prompt = (seat: number) => {
      const others = [...before].filter(([other]) => other !== seat).map(([, answer]) => quoted(work, answer));
      return discussPrompt(work.context, before.get(seat)?.text ?? '', others);
    };
    latest = await askAll(work, [...before.keys()], prompt, 'Discussing');
    latest.forEach(work.post);
    agreed = [...latest.values()].every((a) => parseAgreed(a.text) === true);
  }

  const answers = [...latest.values()];
  let userSays: string | undefined;
  if (!agreed) {
    const question = 'The AIs did not agree. Which position should we take?';
    const names = answers.map((a) => work.nameOf(a.agentId));
    const first = answers[0]?.agentId ?? '';
    userSays = await work.askUser(first, `${question}\n\n${overview(work, answers)}`, names, question);
    const chosen = picked(work, answers, userSays);
    if (chosen) return chosen;
  }

  const [writer = 0] = latest.keys();
  const positions = answers.map((a) => quoted(work, a));
  const joint = await work.ask(writer, jointPrompt(work.context, positions, userSays), 'Writing the joint answer');
  work.post(joint);
  return joint;
};

function quoted(work: ModeWork, answer: Answer): string {
  return material(`position of ${work.nameOf(answer.agentId)}`, clip(answer.text, 20_000));
}
