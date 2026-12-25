export interface DiffLine {
  kind: 'added' | 'removed' | 'same';
  text: string;
}

/** The lines in a Git diff of one file, without what only Git needs. */
export function linesOf(diff: string): DiffLine[] {
  // The part before the first "@@" names the file.
  const hunks = diff.split(/^@@ .*$/m).slice(1);
  const lines = hunks.flatMap((hunk) => hunk.split('\n').filter((line) => /^[-+ ]/.test(line)));
  const shown = lines.map((line): DiffLine => ({ kind: line[0] === '+' ? 'added' : line[0] === '-' ? 'removed' : 'same', text: line.slice(1) }));
  // The app's own note about a diff that was cut.
  const note = /^\[.+\]$/m.exec(diff.slice(diff.lastIndexOf('\n') + 1))?.[0];
  return note ? [...shown, { kind: 'same', text: note }] : shown;
}
