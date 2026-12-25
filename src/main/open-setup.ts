import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { app } from 'electron';

/** Opens the setup in its own window. It installs what is missing and opens the sign-ins. */
export function openSetup(): void {
  const script = join(app.isPackaged ? process.resourcesPath : join(app.getAppPath(), 'build'), 'setup', 'setup.ps1');
  // "start" gives it a real console, because it asks questions.
  const command = `/d /c start "Tablemates Setup" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${script}"`;
  spawn('cmd.exe', [command], { windowsVerbatimArguments: true, windowsHide: true, detached: true, stdio: 'ignore' })
    .on('error', (error) => console.error('The setup could not be opened:', error))
    .unref();
}
