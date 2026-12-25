import { closeSync, openSync, readdirSync, readSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isProtected, pathInside } from '../gate/policy';

/** What the AIs may be shown of the project. They never get a secret or anything outside it. */

const SKIPPED = new Set(['.git', 'node_modules', '.venv', 'venv', '__pycache__', 'dist', 'out', 'build', 'target', 'bin', 'obj', '.next', 'release']);
const MAX_LISTED = 400;
const MAX_FILES = 20;
const PER_FILE = 60_000;
const TOTAL = 160_000;

/** Paths of the project's files, nearest the top first. Links are not followed. */
export function listProjectFiles(projectDir: string, max = MAX_LISTED): string[] {
  const found: string[] = [];
  const folders = [''];
  for (let i = 0; i < folders.length && found.length < max; i++) {
    const folder = folders[i] ?? '';
    for (const entry of entriesOf(join(projectDir, folder))) {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink() || isProtected(path)) continue;
      if (entry.isDirectory()) {
        if (!SKIPPED.has(entry.name.toLowerCase())) folders.push(path);
      } else if (entry.isFile() && found.length < max) found.push(path);
    }
  }
  return found;
}

/** The contents of the chosen files, with a note for whatever was cut or left out. */
export function readProjectFiles(projectDir: string, files: string[]): string {
  let room = TOTAL;
  const blocks = files.slice(0, MAX_FILES).map((file) => {
    const read = readOne(projectDir, file, Math.min(PER_FILE, room));
    if (typeof read === 'string') return `[${file}: not shown, ${read}]`;
    room -= read.text.length;
    const note = read.cut ? '\n[The rest of this file was cut here. Do not give this file back whole: describe the change to make in it.]' : '';
    return `### ${file}\n\`\`\`\n${read.text}\n\`\`\`${note}`;
  });
  if (files.length > MAX_FILES) blocks.push(`[${files.length - MAX_FILES} more files were left out.]`);
  return blocks.join('\n\n');
}

/** The text of one file, or the reason it is not shown. */
function readOne(projectDir: string, file: string, max: number): { text: string; cut: boolean } | string {
  const inside = pathInside(projectDir, file);
  if (!inside) return 'it is outside the project';
  if (isProtected(file) || isProtected(inside)) return 'it can hold secrets';
  if (max <= 0) return 'there is no room left';
  try {
    const path = join(projectDir, inside);
    const stats = statSync(path);
    if (!stats.isFile()) return 'it is not a file';
    const buffer = Buffer.alloc(Math.min(stats.size, max));
    const handle = openSync(path, 'r');
    try {
      readSync(handle, buffer, 0, buffer.length, 0);
    } finally {
      closeSync(handle);
    }
    if (buffer.includes(0)) return 'it is not a text file';
    return { text: buffer.toString('utf8'), cut: stats.size > buffer.length };
  } catch {
    return 'it could not be read';
  }
}

function entriesOf(folder: string) {
  try {
    return readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}
