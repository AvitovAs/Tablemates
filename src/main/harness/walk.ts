/** The walk: a few steps that Claude writes at the end of its report, and that the app then does in the finished page. */

export type Step =
  | { do: 'type'; text: string; field: string }
  | { do: 'click'; name: string }
  | { do: 'see'; text: string }
  | { do: 'reopen' };

export interface Walk {
  file: string;
  steps: string[];
}

const MAX_STEPS = 8;
const START = /^[\s*`#>-]*WALK\**:[\s*]*(.*)$/i;
const FENCE = /^\s*```/;
const VERB = /^(type|click|see|reopen)\b/i;

/** One step, or undefined when it is not written the agreed way. Steps are only ever data, never code. */
export function readStep(line: string): Step | undefined {
  const plain = tidy(line);
  const type = /^type "(.+)" (?:in|into) "(.+)"$/i.exec(plain);
  if (type?.[1] && type[2]) return { do: 'type', text: type[1], field: type[2] };
  const one = /^(click|see) "(.+)"$/i.exec(plain);
  if (one?.[1] && one[2]) return one[1].toLowerCase() === 'see' ? { do: 'see', text: one[2] } : { do: 'click', name: one[2] };
  return /^reopen$/i.test(plain) ? { do: 'reopen' } : undefined;
}

/** The last walk in an answer. One line that cannot be read makes the whole walk useless. */
export function parseWalk(answer: string): Walk | undefined {
  const lines = answer.split('\n');
  const found = findWalk(lines);
  if (!found) return undefined;
  const steps = lines.slice(found.start + 1, found.end).filter((line) => !FENCE.test(line)).map(tidy).filter(Boolean);
  if (!steps.length || steps.length > MAX_STEPS || !steps.every(readStep)) return undefined;
  const file = (START.exec(lines[found.start] ?? '')?.[1] ?? '').replace(/[`"*]/g, '').trim().replaceAll('\\', '/').replace(/^\.\//, '');
  return { file, steps };
}

/** The answer without its walks, which only the app needs. */
export function withoutWalk(answer: string): string {
  const lines = answer.split('\n');
  for (let found = findWalk(lines); found; found = findWalk(lines)) lines.splice(found.from, found.end - found.from);
  return lines.join('\n').trim();
}

/** The last walk: its WALK line, the line after its steps, and where it begins when it is in a code block. */
function findWalk(lines: string[]): { from: number; start: number; end: number } | undefined {
  for (let start = lines.length - 1; start >= 0; start--) {
    const file = START.exec(lines[start] ?? '')?.[1];
    if (file === undefined) continue;
    const fencedBefore = FENCE.test(lines[start - 1] ?? '');
    const end = endOfSteps(lines, start + 1, fencedBefore);
    // An ordinary sentence may also begin with "Walk:".
    if (end > start + 1 || /\.html?\b/i.test(file)) return { from: fencedBefore ? start - 1 : start, start, end };
  }
  return undefined;
}

function endOfSteps(lines: string[], first: number, fenced: boolean): number {
  let end = first;
  let gap = false;
  for (let i = first; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (FENCE.test(line)) {
      if (fenced) return i + 1;
      if (end > first) return end;
      fenced = true;
    } else if (!line.trim()) gap = true;
    // After an empty line, "See the notes" may already belong to the report.
    else if (gap ? readStep(line) : VERB.test(tidy(line))) end = i + 1;
    else return end;
  }
  return end;
}

/** Without list signs, and with straight quotes. */
function tidy(line: string): string {
  return line.replace(/[“”„«»]/g, '"').replace(/^[\s*`>•-]*(?:\d+[.)]\s+)?/, '').replace(/[\s`]+$/, '');
}
