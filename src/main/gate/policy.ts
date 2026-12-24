import { realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

/**
 * The rules of the execution gate, as one pure function: what may Claude do without asking?
 * Reading, editing and testing inside the project is allowed. Everything else asks, and tools
 * this file does not know are refused.
 */
export interface ToolCall {
  tool: string;
  input: Record<string, unknown>;
}

export interface Verdict {
  decision: 'allow' | 'ask' | 'deny';
  /** Short name of the action, for the approval card. */
  title: string;
  /** The exact command or change. */
  detail: string;
  reason: string;
  /** The file itself is protected, so its content is shown to the user but not saved in the history. */
  secret?: boolean;
}

const EDIT_TOOLS = ['Write', 'Edit'];
const COMMAND_TOOLS = ['Bash', 'PowerShell'];
/** Tools that only change Claude's own notes or read output of a command that was already approved. */
const HARMLESS_TOOLS = ['TodoWrite', 'TaskCreate', 'TaskUpdate', 'TaskList', 'TaskGet', 'TaskOutput', 'TaskStop', 'BashOutput', 'KillShell'];
const HELPER_TOOLS = ['Agent', 'Task'];

/** The only tools the executor is started with. Kept beside the rules so they cannot drift apart. */
export const EXECUTOR_TOOLS = ['Read', 'Glob', 'Grep', ...EDIT_TOOLS, 'Bash', 'Agent', 'TodoWrite'];

/** Commands that only read, build or test. Matched whole, after rejecting anything a shell would interpret. */
const SAFE_COMMANDS: readonly RegExp[] = [
  /^npm (test|run (test|build|lint|typecheck|check))$/,
  // Without --no-install, npx downloads a package that is missing.
  /^npx --no-install (vitest run|tsc --noEmit)$/,
  /^node --(test|version)$/,
  /^(python|py) -m (pytest|unittest)$/,
  /^pytest( -q)?$/,
  /^(dotnet|cargo) (build|test)$/,
  /^go (build|test) \.\/\.\.\.$/,
  /^git (status|diff|log)( --(stat|staged|oneline|short))*$/,
  /^(ls|pwd)$/,
];

const SHELL_SYNTAX = /[;&|<>$`(){}[\]!*?'"\\\r\n%^~#]/;

/** Files that hold secrets. Searches, undo copies and the other AIs never get them. "*" is any text. */
export const SECRET_GLOBS: readonly string[] = [
  '.env*', '*.env', '.npmrc', '.netrc', '.pypirc', '.git-credentials', 'secrets.json',
  'id_rsa*', 'id_ed25519*', 'id_ecdsa*', '*.pem', '*.key', '*.pfx', '*.p12', '*.ppk',
];
const SECRET_NAME = new RegExp(`^(${SECRET_GLOBS.map((name) => name.replaceAll('.', '\\.').replaceAll('*', '.*')).join('|')})$`, 'i');
/** Folders whose files make other programs run things. */
const PROTECTED_FOLDERS = ['.git', '.github', '.husky', '.vscode', '.claude', '.agents', '.codex'];
/** A search pattern that climbs out of the folder, or starts from a drive, the root or the home folder. */
const LEAVES_FOLDER = /(^|[\\/{,])\.\.([\\/},]|$)|^([a-z]:|[\\/~])/i;

export function judge({ tool, input }: ToolCall, projectDir: string): Verdict {
  if (tool === 'Read') return judgeFile('Read', input.file_path, input, projectDir);
  if (tool === 'Glob') return judgeFile('Read', input.path, input, projectDir, String(input.pattern ?? ''));
  if (tool === 'Grep') return judgeFile('Read', input.path, input, projectDir, String(input.glob ?? ''));
  if (EDIT_TOOLS.includes(tool)) return judgeFile('Change', input.file_path, input, projectDir);
  if (COMMAND_TOOLS.includes(tool)) return judgeCommand(input);
  if (HELPER_TOOLS.includes(tool) && input.isolation) {
    // Such a helper would work in the cloud or in another folder, where this gate cannot see it.
    return { decision: 'deny', title: tool, detail: describe(input), reason: 'Helpers may only work here. Start it without "isolation"' };
  }
  if (HARMLESS_TOOLS.includes(tool) || HELPER_TOOLS.includes(tool)) {
    return { decision: 'allow', title: tool, detail: '', reason: 'Does not touch the PC by itself' };
  }
  return { decision: 'deny', title: tool, detail: describe(input), reason: `The gate has no rule for the tool "${tool}"` };
}

/** A search covers many files at once, so the ones with secrets are taken out of it. Later patterns win. */
export function withoutSecrets({ tool, input }: ToolCall): Record<string, unknown> {
  if (tool !== 'Grep') return input;
  const anyCase = (name: string) => name.replace(/[a-z]/g, (letter) => `[${letter}${letter.toUpperCase()}]`);
  const excluded = SECRET_GLOBS.map((name) => `!**/${anyCase(name)}`);
  return { ...input, glob: [input.glob, ...excluded].filter(Boolean).join(' ') };
}

function judgeFile(
  verb: 'Read' | 'Change',
  path: unknown,
  input: Record<string, unknown>,
  projectDir: string,
  searchPattern = '',
): Verdict {
  const target = String(path ?? projectDir);
  const inside = pathInside(projectDir, target);
  const title = `${verb} ${inside || basename(target)}`;
  const detail = verb === 'Change' ? describeEdit(target, input) : target;
  const secret = isProtected(inside ?? basename(target));

  if (inside === null) return { decision: 'ask', title, detail, secret, reason: 'It is outside the project folder' };
  if (secret) return { decision: 'ask', title, detail, secret, reason: 'This file can hold secrets or make other programs run things' };
  if (LEAVES_FOLDER.test(searchPattern)) {
    return { decision: 'ask', title, detail: searchPattern, reason: 'The search reaches outside the project folder' };
  }
  return { decision: 'allow', title, detail, reason: 'Inside the project folder' };
}

function judgeCommand(input: Record<string, unknown>): Verdict {
  const command = String(input.command ?? '').trim();
  const base = { title: 'Run a command', detail: command };
  if (input.dangerouslyDisableSandbox) return { ...base, decision: 'ask', reason: 'It asks to run without the sandbox' };
  if (!SHELL_SYNTAX.test(command) && SAFE_COMMANDS.some((safe) => safe.test(command))) {
    return { ...base, decision: 'allow', reason: 'A known build, test or read-only command' };
  }
  return { ...base, decision: 'ask', reason: 'It is not on the short list of build and test commands' };
}

/** True for paths, relative to the project, that need a yes from the user. */
export function isProtected(relativePath: string): boolean {
  // Windows ignores dots and spaces at the end of a name, so ".npmrc." can be ".npmrc".
  const parts = relativePath.split(/[\\/]/).filter(Boolean).map((part) => part.replace(/[. ]+$/, '').toLowerCase());
  // A colon gives a file or folder a second name on Windows, such as "notes.txt:x" or ".git::$INDEX_ALLOCATION".
  return parts.some((part) => part.includes(':') || PROTECTED_FOLDERS.includes(part)) || SECRET_NAME.test(parts.at(-1) ?? '');
}

/** The path relative to the folder, or null when it is outside. Follows links, so a link cannot lead out. */
export function pathInside(folder: string, target: string): string | null {
  // Even looking at a network path makes Windows sign in to that server, so refuse it untouched.
  if (/^[\\/]{2}/.test(target)) return null;
  // Programs may read "~" as the home folder, and may drop spaces around a path.
  if (target.startsWith('~') || target !== target.trim()) return null;
  const root = realPath(resolve(folder));
  const full = realPath(resolve(folder, target));
  const path = relative(root, full);
  return path === '..' || path.startsWith(`..${sep}`) || isAbsolute(path) ? null : path;
}

/** Resolves links in the part of the path that exists. The rest may be a file about to be created. */
function realPath(path: string): string {
  try {
    return realpathSync.native(path);
  } catch {
    const parent = dirname(path);
    return parent === path ? path : join(realPath(parent), basename(path));
  }
}

function describeEdit(target: string, input: Record<string, unknown>): string {
  if (typeof input.content === 'string') return `${target}\n\n${input.content}`;
  const where = input.replace_all ? `${target} (every place it occurs)` : target;
  return `${where}\n\n- ${String(input.old_string ?? '')}\n+ ${String(input.new_string ?? '')}`;
}

function describe(input: Record<string, unknown>): string {
  return JSON.stringify(input, null, 2);
}
