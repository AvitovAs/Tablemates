import type { Mode } from './mode';

export const solo: Mode = async (work) => {
  const answer = await work.ask(0, work.context, 'Working on it');
  work.post(answer);
  return answer;
};
