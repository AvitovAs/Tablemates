import { statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { needsServer, openLocked } from './page-window';

const LOAD_MS = 8000;
/** Pages often fade in or draw themselves just after loading. */
const SETTLE_MS = 1200;
const WIDTH = 720;

/** One at a time, because they share a window name. */
let turn: Promise<unknown> = Promise.resolve();
const KEEP = 20;
const taken = new Map<string, string>();

/** A page can look different when only its other files changed, such as its style sheet. */
export function forgetPictures(): void {
  taken.clear();
}

/** A picture of a finished page as a data URL, taken out of sight. Empty when there is nothing to see. */
export function pagePicture(projectDir: string, file: string): Promise<string> {
  const path = join(projectDir, file);
  const next = turn.then(async () => {
    const key = `${path}:${statSync(path).mtimeMs}`;
    const picture = taken.get(key) ?? (await take(projectDir, path));
    // On a busy PC it can come too late. Then the next look tries again.
    if (picture) taken.set(key, picture);
    const [oldest] = taken.keys();
    if (taken.size > KEEP && oldest) taken.delete(oldest);
    return picture;
  });
  turn = next.catch(() => undefined);
  return next;
}

async function take(projectDir: string, path: string): Promise<string> {
  if (needsServer(path)) return '';
  const window = await openLocked('page-picture', projectDir);
  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
  try {
    // The page starts as it does for someone who opens it for the first time.
    await window.webContents.session.clearStorageData();
    await Promise.race([window.loadURL(pathToFileURL(path).href), wait(LOAD_MS)]);
    await wait(SETTLE_MS);
    // A page that hangs never gives a picture.
    const picture = await Promise.race([window.webContents.capturePage(undefined, { stayHidden: true }), wait(LOAD_MS)]);
    return !picture || picture.isEmpty() ? '' : `data:image/jpeg;base64,${picture.resize({ width: WIDTH, quality: 'best' }).toJPEG(85).toString('base64')}`;
  } finally {
    window.destroy();
  }
}
