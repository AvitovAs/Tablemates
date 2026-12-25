/** A very small reader for message text: paragraphs, code blocks, lists, tables, `code` and **bold**. */

type Block =
  | { kind: 'text'; lines: string[] }
  | { kind: 'code'; text: string }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] };

const LIST_ITEM = /^\s*([-*]|\d+[.)])\s+(.*)$/;
/** The line of dashes under the head of a table. */
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$|^\s*\|\s*:?-+:?\s*\|\s*$/;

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
    // A whole web page that came without a code block.
    if (/^\s*<(!doctype html|html\b)/i.test(line)) {
      const end = lines.findIndex((l, at) => at >= i && /<\/html>/i.test(l));
      // A lone "<html>" line is only a line of code. A page that starts with its doctype was cut off.
      if (end >= 0 || /doctype/i.test(line)) {
        const last = end < 0 ? lines.length - 1 : end;
        blocks.push({ kind: 'code', text: lines.slice(i, last + 1).join('\n') });
        open = null;
        i = last;
        continue;
      }
    }
    if (!line.trim()) {
      open = null;
      continue;
    }
    if (line.includes('|') && TABLE_RULE.test(lines[i + 1] ?? '')) {
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i].includes('|'); i++) rows.push(cellsOf(lines[i]));
      i--;
      blocks.push({ kind: 'table', head: cellsOf(line), rows });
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

function cellsOf(line: string): string[] {
  const inside = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  return inside.split(/(?<!\\)\|/).map((cell) => cell.trim().replaceAll('\\|', '|'));
}

/** Splits a line so that the odd-numbered pieces are `code` or **bold**. */
export function parseInline(line: string): string[] {
  return line.split(/(`[^`]+`|\*\*[^*]+\*\*)/);
}
