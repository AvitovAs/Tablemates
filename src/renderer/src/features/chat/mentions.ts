/** Finding and completing "@name" while you type. */

export interface Mention {
  /** Where the "@" is. */
  start: number;
  query: string;
}

export function mentionAt(text: string, caret: number): Mention | null {
  const match = /(^|\s)@([^\s@]*)$/.exec(text.slice(0, caret));
  return match ? { start: caret - match[2].length - 1, query: match[2] } : null;
}

export function matchingNames(names: string[], mention: Mention | null): string[] {
  if (!mention) return [];
  return names.filter((name) => name.toLowerCase().startsWith(mention.query.toLowerCase()));
}

/** Puts the chosen name into the text and says where the caret goes. */
export function completeMention(text: string, mention: Mention, caret: number, name: string) {
  const before = `${text.slice(0, mention.start)}@${name} `;
  return { text: before + text.slice(caret).trimStart(), caret: before.length };
}
