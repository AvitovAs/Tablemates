import { join } from 'node:path';
import { BrowserWindow, dialog, nativeTheme } from 'electron';

/** Opens the one window. It shows only the app's own page and has no access to Node. The one permission it gets is to copy text. */
export function openWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 900,
    minHeight: 620,
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#151e3a' : '#1f3268',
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
  webContents.session.setPermissionRequestHandler((_contents, permission, answer) => answer(permission === 'clipboard-sanitized-write'));

  const devServer = process.env.ELECTRON_RENDERER_URL;
  void (devServer ? window.loadURL(devServer) : window.loadFile(join(import.meta.dirname, '../renderer/index.html')));
  return window;
}

/** Closing the window ends the app, so it asks first when that would stop the team's work. */
export function askBeforeClosing(window: BrowserWindow, isWorking: () => boolean): void {
  window.on('close', (event) => {
    if (!isWorking()) return;
    const choice = dialog.showMessageBoxSync(window, {
      type: 'question',
      message: 'The team is still working.',
      detail: 'Closing Tablemates stops the work. Finished steps stay as they are.',
      buttons: ['Keep working', 'Stop and close'],
      defaultId: 0,
      cancelId: 0,
    });
    if (choice === 0) event.preventDefault();
  });
}
