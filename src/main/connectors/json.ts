/** Small helpers to read JSON from another program without trusting its shape. */

export type JsonObject = Record<string, unknown>;

export function asObject(value: unknown): JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as JsonObject) : {};
}

export function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function asNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** Undefined when the text is not JSON. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** The object in an answer. An AI without a schema option often puts a code block or a sentence around it. */
export function jsonIn(answer: string): unknown {
  return parseJson(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1));
}

/** The first line of a text, cut to a length that fits in a speech bubble. */
export function shortText(text: string, limit = 80): string {
  const line = text.trim().split(/\r?\n/)[0] ?? '';
  return line.length > limit ? `${line.slice(0, limit - 3)}...` : line;
}
