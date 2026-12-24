import type { Helper } from '@shared/events';

const WORDS: [Helper['state'], string][] = [
  ['thinking', 'working'],
  ['waiting', 'waiting for you'],
  ['done', 'done'],
  ['failed', 'failed'],
  ['unknown', 'not reported'],
];

/** For example "2 working, 1 done". */
export function helperSummary(helpers: Helper[]): string {
  return WORDS.map(([state, word]) => [helpers.filter((h) => h.state === state).length, word] as const)
    .filter(([count]) => count > 0)
    .map(([count, word]) => `${count} ${word}`)
    .join(', ');
}
