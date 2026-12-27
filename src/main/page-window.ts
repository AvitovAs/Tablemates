import { readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrowserWindow, session } from 'electron';
import { isProtected } from './gate/policy';

export const DESKTOP = { width: 1100, height: 800 };
const LOOKS = ['stylesheet', 'image', 'font', 'media'];
const PARTS = ['mainFrame', 'script', ...LOOKS];

/** True for a page that cannot work when it is opened as a file. */
export const needsServer = (path: string) => /<script[^>]*(type=["']?module|src=["']?\/)/i.test(readFileSync(path, 'utf8'));

interface Watch {
  /** The page asked the web for something that it needs to work. */
  onWeb?: () => void;
  /** The page tried something that is not allowed here, such as opening another page. */
  onHeldBack?: () => void;
  onMissing?: (file: string) => void;
}

/**
 * A window out of sight for a page that the team made. Only parts of the project may load in it. No network, windows,
 * downloads or Node. `name` keeps what a page saves here apart from the others, so use one window per name at a time.
 */
export async function openLocked(name: 'page-check' | 'page-picture', projectDir: string, watch: Watch = {}): Promise<BrowserWindow> {
  const inside = session.fromPartition(name);
  inside.webRequest.onBeforeRequest(({ url, resourceType }, done) => {
    if (/^(https?|wss?):/i.test(url) && !LOOKS.includes(resourceType)) watch.onWeb?.();
    const allowed = /^(data|blob):/i.test(url) || (PARTS.includes(resourceType) && isPart(projectDir, url));
    // For example a page that asks its own server, which does not run here.
    if (!allowed && !LOOKS.includes(resourceType)) watch.onHeldBack?.();
    done({ cancel: !allowed });
  });
  inside.webRequest.onErrorOccurred(({ url, error }) => {
    if (error === 'net::ERR_FILE_NOT_FOUND') watch.onMissing?.(url.split('/').at(-1) ?? '');
  });
  // WebRTC and WebTransport never ask onBeforeRequest. A dead end as the way out stops them too.
  await inside.setProxy({ mode: 'fixed_servers', proxyRules: '127.0.0.1:1', proxyBypassRules: '<-loopback>' });
  inside.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
  inside.setPermissionCheckHandler(() => false);
  inside.removeAllListeners('will-download');
  inside.on('will-download', (event) => event.preventDefault());

  const window = new BrowserWindow({
    ...DESKTOP,
    show: false,
    useContentSize: true,
    frame: false,
    webPreferences: { session: inside, sandbox: true, contextIsolation: true, disableDialogs: true, backgroundThrottling: false },
  });
  const { webContents } = window;
  webContents.setAudioMuted(true);
  webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
  webContents.setWindowOpenHandler(() => {
    watch.onHeldBack?.();
    return { action: 'deny' };
  });
  webContents.on('will-navigate', (event) => {
    watch.onHeldBack?.();
    event.preventDefault();
  });
  webContents.on('will-prevent-unload', (event) => event.preventDefault());
  return window;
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
