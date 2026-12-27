import { homedir } from 'node:os';
import { join } from 'node:path';
import { findProgram, wingetFolders } from '../../platform/find-program';

/** Claude Code, as the user installed it from Anthropic. The app does not bring its own. */
export function claudeProgram(): string | undefined {
  return findProgram('claude', [join(homedir(), '.local', 'bin'), ...wingetFolders('Anthropic.ClaudeCode')]);
}
