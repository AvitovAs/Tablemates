import { findProgram, wingetFolders } from '../../platform/find-program';

// Without the right to make links, winget leaves the program under its long name.
const NAMES = ['codex', 'codex-x86_64-pc-windows-msvc', 'codex-aarch64-pc-windows-msvc'];

/** OpenAI's Codex, as the user installed it. */
export function codexProgram(): string | undefined {
  const folders = wingetFolders('OpenAI.Codex');
  for (const name of NAMES) {
    const program = findProgram(name, folders);
    if (program) return program;
  }
  return undefined;
}
