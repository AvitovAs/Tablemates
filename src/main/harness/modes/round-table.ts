import { discussPrompt, jointPrompt, material, positionPrompt } from '../prompts';
import { clip } from '../text';
import { askAll, type Answer, type Mode, type ModeWork } from './mode';

/** All give a position, answer each other once, and one writes the joint answer. More rounds cost much and change little. */
export const roundTable: Mode = async (work) => {
  const first = await askAll(work, [...Array(work.seats).keys()], () => positionPrompt(work.context), 'Forming a view');
  first.forEach(work.post);
  const [[writer, only] = []] = first;
  if (writer === undefined || !only) throw new Error('Nobody answered.');
  if (first.size === 1) return only;

  const prompt = (seat: number) => {
    const others = [...first].filter(([other]) => other !== seat).map(([, answer]) => quoted(work, answer));
    return discussPrompt(work.context, first.get(seat)?.text ?? '', others);
  };
  const latest = await askAll(work, [...first.keys()], prompt, 'Discussing');
  latest.forEach(work.post);

  const positions = [...latest.values()].map((a) => quoted(work, a));
  const joint = await work.ask([...latest.keys()][0] ?? writer, jointPrompt(work.context, positions), 'Writing the joint answer');
  work.post(joint);
  return joint;
};

function quoted(work: ModeWork, answer: Answer): string {
  return material(`position of ${work.nameOf(answer.agentId)}`, clip(answer.text, 20_000));
}
