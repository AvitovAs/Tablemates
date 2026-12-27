import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { BrowserWindow } from 'electron';
import type { PageResult } from './harness/types';
import { hands } from './page-hands';
import { DESKTOP, needsServer, openLocked } from './page-window';
import { takeWalk, type WalkPage } from './page-walk';

const LOAD_MS = 8000;
/** Errors often come from code that starts just after loading. */
const SETTLE_MS = 1500;
const ANSWER_MS = 1500;
const PHONE = { width: 375, height: 700 };
const SMALL_MS = 300;
/** Any number but 0: the app's own code in the page, apart from the page's code. */
const OWN_WORLD = 1001;
/** Nobody sits at the page to answer it. Copying only pretends to work, so that what you copied stays yours. */
const NOBODY_THERE = `
  window.confirm = () => true;
  window.print = () => {};
  document.execCommand = () => true;
  if (navigator.clipboard) navigator.clipboard.write = navigator.clipboard.writeText = async () => {};
  0`;
/** Errors that come from being out of sight. */
const NOT_A_FAULT = /clipboard|NotAllowedError|prompt\(\)/i;
const MAX_ERRORS = 5;
const MAX_LENGTH = 300;

/**
 * Opens a finished web page out of sight and returns the errors it shows, how it fits on a phone and what happened when the
 * app did `steps` in it, or undefined when that would prove nothing. The page is locked in, see
 * page-window.ts, and its code can read no file as text, because its errors are shown to Claude.
 */
export async function checkPage(projectDir: string, file: string, steps?: string[]): Promise<PageResult | undefined> {
  const path = join(projectDir, file);
  // These need a server, so they would fail here although they are fine.
  if (needsServer(path)) return undefined;

  const errors = new Set<string>();
  const add = (error: string) => errors.add(error.slice(0, MAX_LENGTH));
  let needsWeb = false;
  let outOfReach = false;
  const window = await openLocked('page-check', projectDir, {
    onWeb: () => (needsWeb = true),
    onHeldBack: () => (outOfReach = true),
    onMissing: (name) => add(`Missing file: ${name}`),
  });
  const { webContents } = window;
  const inside = webContents.session;
  webContents.on('console-message', ({ level, message, lineNumber }) => {
    if (level === 'error' && /^Uncaught\b/.test(message)) add(`${message.slice(0, MAX_LENGTH - 20)} (line ${lineNumber})`);
  });
  const url = pathToFileURL(path).href;
  try {
    // What another page saved here must not show up in this one.
    await inside.clearStorageData();
    const loaded = await within(LOAD_MS, window.loadURL(url));
    if (loaded) await wait(SETTLE_MS);
    // A page that hangs in an endless loop never answers.
    if (!loaded || !(await within(ANSWER_MS, webContents.executeJavaScript('1')))) add('The page did not finish loading, or it hangs.');
    if (needsWeb) return undefined;
    const result: PageResult = { errors: [...errors].slice(0, MAX_ERRORS), phone: await tooWide(window).catch(() => undefined) };
    if (!steps || errors.size) return result;
    errors.clear();
    outOfReach = false;
    window.setContentSize(DESKTOP.width, DESKTOP.height);
    await inside.clearStorageData();
    const seen = {
      errors: () => [...errors].filter((e) => !NOT_A_FAULT.test(e)),
      heldBack: () => needsWeb || outOfReach || [...errors].some((e) => NOT_A_FAULT.test(e)),
    };
    return { ...result, tried: await tryPage(window, url, steps, seen).catch(() => undefined) };
  } finally {
    window.destroy();
  }
}

async function tryPage(window: BrowserWindow, url: string, steps: string[], seen: Pick<WalkPage, 'errors' | 'heldBack'>) {
  const { webContents } = window;
  const run = (code: string) => webContents.executeJavaScriptInIsolatedWorld(OWN_WORLD, [{ code }]);
  const open = async () => {
    await within(LOAD_MS, window.loadURL(url));
    await within(ANSWER_MS, webContents.executeJavaScript(NOBODY_THERE));
    await wait(SMALL_MS);
  };
  const page: WalkPage = {
    act: async (act) => (await Promise.race([run(`(${hands})(${JSON.stringify(act)})`), wait(ANSWER_MS)])) || undefined,
    reopen: async () => {
      // What only lasts as long as the tab is gone tomorrow.
      await within(ANSWER_MS, run('sessionStorage.clear()'));
      await within(LOAD_MS, window.loadURL('about:blank'));
      await open();
    },
    ...seen,
  };
  await open();
  return takeWalk(page, steps);
}

async function tooWide(window: BrowserWindow): Promise<number | undefined> {
  window.setContentSize(PHONE.width, PHONE.height);
  await wait(SMALL_MS);
  const measured = window.webContents.executeJavaScript(
    "[innerWidth, document.documentElement.scrollWidth, [document.documentElement, document.body].some((e) => /hidden|clip/.test(getComputedStyle(e).overflowX))]",
  );
  const [inner, needed, cutOff] = (await Promise.race([measured, wait(ANSWER_MS)])) || [];
  // Windows may refuse to make a window this small. What a page cuts off on purpose is not too wide.
  return !cutOff && inner && inner <= PHONE.width ? Math.max(0, needed - inner) : undefined;
}

const wait = (ms: number) => new Promise<false>((resolve) => setTimeout(resolve, ms, false));

/** False when it takes longer than this. */
const within = (ms: number, work: Promise<unknown>) => Promise.race([work.then(() => true), wait(ms)]);
