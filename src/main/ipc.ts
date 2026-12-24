import { type BrowserWindow, ipcMain } from 'electron';
import { API_METHODS, type HarnessApi } from '@shared/api';

type Method = (typeof API_METHODS)[number];
export type ApiHandlers = { [M in Method]: HarnessApi[M] };

/** Lets the window call the handlers. Calls from anything but the app's own page are refused. */
export function serveApi(handlers: ApiHandlers, getWindow: () => BrowserWindow | undefined): void {
  for (const method of API_METHODS) {
    ipcMain.handle(method, (event, ...args: unknown[]) => {
      if (event.senderFrame !== getWindow()?.webContents.mainFrame) throw new Error('Refused.');
      return (handlers[method] as (...args: unknown[]) => unknown)(...args);
    });
  }
}
