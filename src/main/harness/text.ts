/** Small helpers for text and errors. */

export function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}\n[The rest was cut here.]`;
}

const SHORT = 700;

/** Lines that are meant for the harness, not for the user. */
const MARKERS = /^[\s*]*VERDICT:.*$/gim;

export function withoutMarkers(answer: string): string {
  return answer.replace(MARKERS, '').trim() || answer.trim();
}

/** The first paragraphs of a long answer. */
export function startOf(whole: string): string {
  if (whole.length <= SHORT) return whole;
  let start = '';
  for (const paragraph of whole.split(/\n\s*\n/)) {
    if (start.length + paragraph.length > SHORT) break;
    start += `${paragraph}\n\n`;
  }
  return `${start.trim() || whole.slice(0, SHORT).trim()}…`;
}

/** A title: the first line, kept short. */
export function headline(text: string, max = 60): string {
  const line = text.trim().split('\n')[0]?.trim() ?? '';
  return line.length <= max ? line : `${line.slice(0, max - 1).trim()}…`;
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
