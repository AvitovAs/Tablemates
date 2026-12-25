/** The few lines an AI can end its answer with, so that the harness knows what to do next. */

interface ParsedQuestion {
  text: string;
  options: string[];
}

export function parseQuestion(answer: string): ParsedQuestion | null {
  const marked = lastLine(answer, /^[\s*]*QUESTION\**:\**(.*)$/)?.[1];
  const line = unbold(marked ?? '');
  if (!line) return onlyAsks(answer);
  // Options need a "|" between them, so that a question ending in "list[0]" stays whole.
  const withOptions = /^(.*?)\s*\[([^[\]]*\|[^[\]]*)\]$/.exec(line);
  if (!withOptions?.[1]) return { text: line, options: [] };
  const options = (withOptions[2] ?? '').split('|').map(unbold);
  return { text: unbold(withOptions[1]), options: options.filter(Boolean) };
}

const LIST_LINE = /^\s*(?:[-*•]|\d{1,2}[.)])\s+(.+)$/;
const LONGEST_QUESTION = 400;

/**
 * An AI that forgets the QUESTION: line often sends the question alone, sometimes with the choices
 * listed under it. Only a whole answer of that shape counts. One with a verdict in it never does, so
 * that a review is not lost.
 */
function onlyAsks(answer: string): ParsedQuestion | null {
  if (answer.includes('```') || /\bVERDICT\**:/i.test(answer)) return null;
  const lines = answer.trim().split(/\r?\n/);
  const listStart = lines.findIndex((line) => LIST_LINE.test(line));
  const end = listStart < 0 ? lines.length : listStart;

  const paragraph = lines.slice(0, end).join('\n').trim();
  if (paragraph.length > LONGEST_QUESTION || /\n\s*\n/.test(paragraph)) return null;
  const text = unbold(paragraph.replace(/\s*\n\s*/g, ' '));
  if (!text.endsWith('?')) return null;

  // Every line after the question has to be a choice.
  const listed = lines.slice(end).filter((line) => line.trim());
  const options = listed.map((line) => unbold(LIST_LINE.exec(line)?.[1] ?? ''));
  return options.every(Boolean) ? { text, options } : null;
}

/** The files an AI asks to see, when it ends its answer with a "NEED FILES:" line. */
export function parseFileRequest(answer: string): string[] {
  const line = lastLine(answer, /^[\s*]*NEED[ _]FILES\**:\**(.*)$/)?.[1] ?? '';
  const paths = line.split(',').map((path) => unbold(path).replace(/^`|`$/g, ''));
  return paths.filter((path) => path && !/^(none|nothing|n\/a|no)\.?$/i.test(path));
}

/** Takes off the stars that bold text leaves at either end. A star in a path, as in "src/*", stays. */
function unbold(text: string): string {
  return text.trim().replace(/^\*\*(?!\/)|(?<![/\\])\*+$/g, '').trim();
}

export function parseVerdict(answer: string): 'approve' | 'fixes' | null {
  const word = lastLine(answer, /^[\s*#>]*VERDICT[\s*]*:[\s*]*(APPROVE|FIXES)D?[\s*.!]*(\(no fixes\)[\s*.]*)?$/i)?.[1];
  if (!word) return null;
  return word.toUpperCase() === 'APPROVE' ? 'approve' : 'fixes';
}

/** The last matching line, not counting lines inside code blocks. */
function lastLine(answer: string, pattern: RegExp): RegExpExecArray | undefined {
  const lines = answer.split(/\r?\n/);
  const fences = lines.flatMap((line, i) => (line.trimStart().startsWith('```') ? [i] : []));
  // A block that was never closed should not hide everything after it.
  if (fences.length % 2) fences.pop();
  let found: RegExpExecArray | undefined;
  let inCode = false;
  lines.forEach((line, i) => {
    if (fences.includes(i)) inCode = !inCode;
    else if (!inCode) found = pattern.exec(line) ?? found;
  });
  return found;
}
