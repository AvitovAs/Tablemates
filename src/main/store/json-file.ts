import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Reads a JSON object. A missing file gives undefined. A damaged one is set aside as *.broken, so the
 * app still starts and nothing is lost.
 */
export function readJsonObject(path: string): Record<string, unknown> | undefined {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
  try {
    const value: unknown = JSON.parse(text);
    if (isObject(value)) return value;
  } catch {
    // Handled below, together with a file that holds something other than an object.
  }
  renameSync(path, `${path}.broken`);
  return undefined;
}

export interface JsonFile {
  /** What the file held when it was opened. */
  saved: Record<string, unknown> | undefined;
  write(value: unknown): void;
}

/**
 * For a file the app must be able to start without. When it cannot be read, because it is locked or may
 * not be opened, nothing is ever written over it, so changes last only until the app is closed.
 */
export function openJsonFile(path: string): JsonFile {
  try {
    return { saved: readJsonObject(path), write: (value) => writeJsonFile(path, value) };
  } catch (error) {
    console.error(`${path} could not be read, so it is left as it is:`, error);
    return { saved: undefined, write: () => undefined };
  }
}

/** Writes beside the file and then swaps, so a crash never leaves half a file behind. */
export function writeJsonFile(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  renameSync(temporary, path);
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
