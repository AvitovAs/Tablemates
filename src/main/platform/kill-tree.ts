import { execFile } from 'node:child_process';
import { join } from 'node:path';

const TASKKILL = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe');

/**
 * Ends a process and what it started, as far as parent links lead. Git Bash breaks those links, so
 * this is only used when no job object could be made (see process-job.ts). Never fails.
 */
export function killTree(pid: number): Promise<void> {
  return new Promise((resolve) => {
    execFile(TASKKILL, ['/pid', String(pid), '/T', '/F'], { windowsHide: true }, () => resolve());
  });
}
