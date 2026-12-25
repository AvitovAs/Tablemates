import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathInside } from './gate/policy';

const FOLDER = 'pictures';
const MAX_BYTES = 10_000_000;
const MAX_PICTURES = 1000;
const pasted = new Set<string>();

/** Pasted while Claude worked, a picture looks like one of its changes. It is yours, so Undo must leave it. */
export const wasPasted = (projectDir: string, file: string): boolean => pasted.has(join(projectDir, file).toLowerCase());

/** Saves a pasted picture in the project and returns its name there. The window picks no name and no other kind of file. */
export function savePicture(projectDir: string, data: unknown): string {
  if (!(data instanceof Uint8Array)) throw new Error('That is not a picture.');
  const kind = kindOf(data);
  if (!kind) throw new Error('Only PNG and JPEG pictures can be added.');
  if (data.length > MAX_BYTES) throw new Error('That picture is too large. The most is 10 MB.');
  // The folder could be a link that leads out of the project.
  if (pathInside(projectDir, FOLDER)?.toLowerCase() !== FOLDER) throw new Error('The pictures folder of this project cannot be used.');
  mkdirSync(join(projectDir, FOLDER), { recursive: true });
  for (let i = 1; i <= MAX_PICTURES; i++) {
    const file = `${FOLDER}/picture-${i}.${kind}`;
    try {
      writeFileSync(join(projectDir, file), data, { flag: 'wx' });
      pasted.add(join(projectDir, file).toLowerCase());
      return file;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
  throw new Error('There are too many pictures in this project.');
}

function kindOf(data: Uint8Array): 'png' | 'jpg' | undefined {
  const starts = (...bytes: number[]) => bytes.every((byte, i) => data[i] === byte);
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png';
  return starts(0xff, 0xd8, 0xff) ? 'jpg' : undefined;
}
