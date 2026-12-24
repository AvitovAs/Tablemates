import { join } from 'node:path';
import { BrowserWindow } from 'electron';

/** Opens the one window. It shows only the app's own page and has no access to Node. */
export function openWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 900,
    minHeight: 620,
    show: false,
    backgroundColor: '#1f3268',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  window.once('ready-to-show', () => window.show());

  const { webContents } = window;
  webContents.on('will-navigate', (event) => event.preventDefault());
  webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  webContents.session.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));

  const devServer = process.env.ELECTRON_RENDERER_URL;
  void (devServer ? window.loadURL(devServer) : window.loadFile(join(import.meta.dirname, '../renderer/index.html')));
  return window;
}
