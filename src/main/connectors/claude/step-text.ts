import { basename, relative } from 'node:path';
import { asObject, asString, shortText } from '../json';

/** A tool call in a few plain words, for the speech bubble. */
export function describeToolUse(tool: string, input: unknown, projectDir: string): string {
  const { file_path, command } = asObject(input);
  const file = shortPath(asString(file_path), projectDir);
  switch (tool) {
    case 'Read':
      return `Reading ${file}`;
    case 'Edit':
      return `Editing ${file}`;
    case 'Write':
      return `Writing ${file}`;
    case 'Glob':
      return 'Looking for files';
    case 'Grep':
      return 'Searching the code';
    case 'Bash':
    case 'PowerShell':
      return shortText(`Running ${asString(command)}`, 60);
    case 'Agent':
    case 'Task':
      return 'Starting a helper';
    case 'TodoWrite':
      return 'Updating its task list';
    default:
      return `Using ${tool}`;
  }
}

function shortPath(file: string, projectDir: string): string {
  if (!file) return 'a file';
  const inside = relative(projectDir, file).replaceAll('\\', '/');
  return !inside || inside.startsWith('..') || inside.includes(':') ? basename(file) : inside;
}
