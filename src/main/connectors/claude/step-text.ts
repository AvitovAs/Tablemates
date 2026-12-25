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
      return `Running ${shortCommand(asString(command).trim())}`;
    case 'Agent':
    case 'Task':
      return 'Starting a helper';
    case 'TodoWrite':
      return 'Updating its task list';
    default:
      return `Using ${tool}`;
  }
}

/** Only the name of the program when the rest could be a password, because steps are saved. */
function shortCommand(command: string): string {
  const known = !/key|token|secret|passw|:\/\//i.test(command) && /^(npm|npx|node|git|python|py|pytest|go|cargo|dotnet|ls)\b[^"'=<>|;&]*/.exec(command)?.[0].trim();
  return shortText(known || command.split(/[\s"'=<>|;&]/)[0] || 'a command', 50);
}

function shortPath(file: string, projectDir: string): string {
  if (!file) return 'a file';
  const inside = relative(projectDir, file).replaceAll('\\', '/');
  return !inside || inside.startsWith('..') || inside.includes(':') ? basename(file) : inside;
}
