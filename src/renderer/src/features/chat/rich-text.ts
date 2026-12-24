/** A very small reader for message text: paragraphs, code blocks, lists, `code` and **bold**. */

export type Block =
  | { kind: 'text'; lines: string[] }
  | { kind: 'code'; text: string }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] };

const LIST_ITEM = /^\s*([-*]|\d+[.)])\s+(.*)$/;

export function parseBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  let open: Block | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trimStart().startsWith('```')) {
      const code: string[] = [];
      while (++i < lines.length && !lines[i].trimStart().startsWith('```')) code.push(lines[i]);
      blocks.push({ kind: 'code', text: code.join('\n') });
      open = null;
      continue;
    }
    if (!line.trim()) {
      open = null;
      continue;
    }
    const item = LIST_ITEM.exec(line);
    if (item) {
      const ordered = /\d/.test(item[1]);
      if (open?.kind !== 'list' || open.ordered !== ordered) {
        open = { kind: 'list', ordered, start: ordered ? parseInt(item[1], 10) : 1, items: [] };
        blocks.push(open);
      }
      open.items.push(item[2]);
    } else {
      if (open?.kind !== 'text') {
        open = { kind: 'text', lines: [] };
        blocks.push(open);
      }
      open.lines.push(line);
    }
  }
  return blocks;
}

/** Splits a line so that the odd-numbered pieces are `code` or **bold**. */
export function parseInline(line: string): string[] {
  return line.split(/(`[^`]+`|\*\*[^*]+\*\*)/);
}
