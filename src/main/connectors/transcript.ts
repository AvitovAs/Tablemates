import type { Progress } from './connector';
import type { ParsedLine } from './parsed-line';

/** Collects the parsed lines of one run into an answer, passing progress on as it comes. */
export function createTranscript(onProgress: (progress: Progress) => void) {
  const messages: { text: string; final: boolean }[] = [];
  const written = new Map<number, string>();
  let response: { text: string; structured?: unknown } | undefined;
  let lastProgress = '';
  const transcript = {
    tokens: 0,
    completed: false,
    failure: undefined as string | undefined,
    breach: undefined as string | undefined,

    add(line: ParsedLine): void {
      if (line.kind === 'progress') {
        // Streams repeat themselves, and every progress is saved in the history.
        const key = JSON.stringify(line.progress);
        if (key !== lastProgress) onProgress(line.progress);
        lastProgress = key;
      } else if (line.kind === 'message') messages.push(line);
      else if (line.kind === 'delta') written.set(line.step, (written.get(line.step) ?? '') + line.text);
      else if (line.kind === 'response') response = line;
      else if (line.kind === 'tokens') transcript.tokens = line.tokens;
      else if (line.kind === 'completed') transcript.completed = true;
      else if (line.kind === 'failure') transcript.failure = line.message;
      else transcript.breach ??= line.detail;
    },

    /** The final answer if one was marked, else the last thing written, else the program's summary. */
    text(): string {
      const final = messages.findLast((message) => message.final) ?? messages.at(-1);
      const lastStep = [...written.values()].findLast((text) => text.trim());
      return (final?.text ?? lastStep ?? response?.text ?? '').trim();
    },

    structured: () => response?.structured,
  };
  return transcript;
}
