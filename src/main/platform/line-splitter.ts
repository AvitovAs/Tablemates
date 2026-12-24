import { StringDecoder } from 'node:string_decoder';

/** Turns chunks of bytes into whole lines, even when a chunk ends inside a character or a CRLF. */
export function createLineSplitter(onLine: (line: string) => void) {
  const decoder = new StringDecoder('utf8');
  let rest = '';
  const emit = (line: string) => onLine(line.replace(/\r$/, ''));

  return {
    push(chunk: Buffer): void {
      const lines = (rest + decoder.write(chunk)).split('\n');
      rest = lines.pop() ?? '';
      lines.forEach(emit);
    },
    /** Hands over a last line that had no line break. */
    end(): void {
      const last = rest + decoder.end();
      rest = '';
      if (last) emit(last);
    },
  };
}
