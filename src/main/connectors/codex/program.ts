import { packageFile } from '../../platform/package-file';

/** The official Codex program, installed as a dependency of the app. */
export function codexProgram(): string | undefined {
  return packageFile('@openai/codex-win32-x64', 'vendor', 'x86_64-pc-windows-msvc', 'bin', 'codex.exe');
}
