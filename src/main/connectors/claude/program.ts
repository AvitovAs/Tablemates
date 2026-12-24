import { packageFile } from '../../platform/package-file';

/** The Claude Code program that comes with the Agent SDK. */
export function claudeProgram(): string | undefined {
  return packageFile('@anthropic-ai/claude-agent-sdk-win32-x64', 'claude.exe');
}
