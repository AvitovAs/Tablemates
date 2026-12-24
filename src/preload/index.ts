import { contextBridge, ipcRenderer } from 'electron';
import { API_METHODS, API_STREAMS } from '@shared/api';

/** Gives the window its only door to the rest of the app: window.harness, shaped like HarnessApi. */
const calls = API_METHODS.map((method) => [method, (...args: unknown[]) => ipcRenderer.invoke(method, ...args)]);

const streams = Object.entries(API_STREAMS).map(([name, channel]) => [
  name,
  (listener: (value: unknown) => void) => {
    const forward = (_event: unknown, value: unknown) => listener(value);
    ipcRenderer.on(channel, forward);
    return () => void ipcRenderer.off(channel, forward);
  },
]);

contextBridge.exposeInMainWorld('harness', Object.fromEntries([...calls, ...streams]));
