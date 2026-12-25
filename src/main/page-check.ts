import { readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BrowserWindow, session } from 'electron';
import { isProtected } from './gate/policy';
import type { PageResult } from './harness/types';

const LOAD_MS = 8000;
/** Errors often come from code that starts just after loading. */
const SETTLE_MS = 1500;
const ANSWER_MS = 1500;
const PHONE = { width: 375, height: 700 };
const SMALL_MS = 300;
const MAX_ERRORS = 5;
const MAX_LENGTH = 300;
const LOOKS = ['stylesheet', 'image', 'font', 'media'];
const PARTS = ['mainFrame', 'script', ...LOOKS];

/**
 * Opens a finished web page out of sight and returns the errors it shows and how it fits on a phone, or undefined when that
 * would prove nothing. The page is locked in: only parts of the project may load, and its code can
 * read no file as text, because its errors are shown to Claude. No network, windows, downloads or Node.
 */
export async function checkPage(projectDir: string, file: string): Promise<PageResult | undefined> {
  const path = join(projectDir, file);
  // These need a server, so they would fail here although they are fine.
  if (/<script[^>]*(type=["']?module|src=["']?\/)/i.test(readFileSync(path, 'utf8'))) return undefined;

  const errors = new Set<string>();
  const add = (error: string) => errors.add(error.slice(0, MAX_LENGTH));
  let needsWeb = false;
  const inside = session.fromPartition('page-check');
  inside.webRequest.onBeforeRequest(({ url, resourceType }, done) => {
    if (/^(https?|wss?):/i.test(url) && !LOOKS.includes(resourceType)) needsWeb = true;
    const allowed = /^(data|blob):/i.test(url) || (PARTS.includes(resourceType) && isPart(projectDir, url));
    done({ cancel: !allowed });
  });
  inside.webRequest.onErrorOccurred(({ url, error }) => {
    if (error === 'net::ERR_FILE_NOT_FOUND') add(`Missing file: ${url.split('/').at(-1)}`);
  });
  // WebRTC and WebTransport never ask onBeforeRequest. A dead end as the way out stops them too.
  await inside.setProxy({ mode: 'fixed_servers', proxyRules: '127.0.0.1:1', proxyBypassRules: '<-loopback>' });
  inside.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
  inside.setPermissionCheckHandler(() => false);
  inside.removeAllListeners('will-download');
  inside.on('will-download', (event) => event.preventDefault());

  const window = new BrowserWindow({
    show: false,
    useContentSize: true,
    frame: false,
    webPreferences: { session: inside, sandbox: true, contextIsolation: true, disableDialogs: true, backgroundThrottling: false },
  });
  const { webContents } = window;
  webContents.setAudioMuted(true);
  webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
  webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  webContents.on('will-navigate', (event) => event.preventDefault());
  webContents.on('console-message', ({ level, message, lineNumber }) => {
    if (level === 'error' && /^Uncaught\b/.test(message)) add(`${message.slice(0, MAX_LENGTH - 20)} (line ${lineNumber})`);
  });
  try {
    const loaded = await within(LOAD_MS, window.loadURL(pathToFileURL(path).href));
    if (loaded) await wait(SETTLE_MS);
    // A page that hangs in an endless loop never answers.
    if (!loaded || !(await within(ANSWER_MS, webContents.executeJavaScript('1')))) add('The page did not finish loading, or it hangs.');
    if (needsWeb) return undefined;
    return { errors: [...errors].slice(0, MAX_ERRORS), phone: await tooWide(window).catch(() => undefined) };
  } finally {
    window.destroy();
  }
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

/** True for a file inside the project, also after following links. A missing file inside it counts, so that it is reported. */
function isPart(projectDir: string, url: string): boolean {
  try {
    const { protocol, host } = new URL(url);
    if (protocol !== 'file:' || host) return false;
    const path = fileURLToPath(url);
    const folder = realpathSync.native(projectDir);
    return isOpen(projectDir, path) && isOpen(folder, real(path) ?? folder);
  } catch {
    return false;
  }
}

function real(path: string): string | undefined {
  try {
    return realpathSync.native(path);
  } catch {
    return undefined;
  }
}

/** Inside the folder, and not a file that may hold secrets. */
function isOpen(folder: string, path: string): boolean {
  const way = relative(folder, path);
  return !way.startsWith('..') && !isAbsolute(way) && !isProtected(way);
}

const wait = (ms: number) => new Promise<false>((resolve) => setTimeout(resolve, ms, false));

/** False when it takes longer than this. */
const within = (ms: number, work: Promise<unknown>) => Promise.race([work.then(() => true), wait(ms)]);
