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

interface Verdict {
  decision: 'allow' | 'ask' | 'deny';
  /** Short name of the action, for the approval card. */
  title: string;
  /** The exact command or change. */
  detail: string;
  reason: string;
  /** The file itself is protected, so its content is shown to the user but not saved in the history. */
  secret?: boolean;
  /** It only runs a program, so a yes may count for the same command later in the request. */
  command?: boolean;
  /** Hard to take back, or its effect is not known. */
  care?: boolean;
}

const EDIT_TOOLS = ['Write', 'Edit'];
const COMMAND_TOOLS = ['Bash', 'PowerShell'];
/** Tools that only change Claude's own notes or read output of a command that was already approved. */
const HARMLESS_TOOLS = ['TodoWrite', 'TaskCreate', 'TaskUpdate', 'TaskList', 'TaskGet', 'TaskOutput', 'TaskStop', 'BashOutput', 'KillShell'];
export const HELPER_TOOLS = ['Agent', 'Task'];

/** The only tools the executor is started with. Kept beside the rules so they cannot drift apart. */
export const EXECUTOR_TOOLS = ['Read', 'Glob', 'Grep', ...EDIT_TOOLS, 'Bash', 'Agent', 'TodoWrite'];

/** These run without asking, and their result says something about the work. */
const BUILDS_AND_TESTS: readonly RegExp[] = [
  /^npm (test|run (test|build|lint|typecheck|check))$/,
  // Also with named test files, which a plain "node --test" would run as well. See testsInside.
  /^node --test( (?!.*(node_modules|\.\.))(\.[\\/])?\w[\w./\\-]*\.test\.(js|mjs|cjs|ts))*$/i,
  /^(dotnet|cargo) (build|test)$/,
  /^go (build|test) \.\/\.\.\.$/,
];

/** Commands that only read, build or test. Matched whole, after rejecting anything a shell would interpret. */
const SAFE_COMMANDS: readonly RegExp[] = [
  ...BUILDS_AND_TESTS,
  // Without --no-install, npx downloads a package that is missing.
  /^npx --no-install (vitest run|tsc --noEmit)$/,
  /^(python|py) -m (pytest|unittest)$/,
  /^pytest( -q)?$/,
  /^git (status|diff|log)( --(stat|staged|oneline|short))*$/,
  /^(ls( -[al]+)?|pwd)$/,
  /^(node|npm|git|python|py) --version$/,
];

const SHELL_SYNTAX = /[;&|<>$`(){}[\]!*?'"\\\r\n%^~#]/;

/** Files that hold secrets. Searches, undo copies and the other AIs never get them. "*" is any text. */
export const SECRET_GLOBS: readonly string[] = [
  '.env*', '*.env', '.npmrc', '.netrc', '.pypirc', '.git-credentials', 'secrets.json', 'secrets.y*ml', 'secrets.toml', 'credentials.json', 'client_secret*.json', 'application_default_credentials.json',
  '*firebase-adminsdk*.json', 'local.settings.json', '.dev.vars', 'wp-config.php', '.htpasswd', 'kubeconfig', '*.kdbx', 'service-account*.json', '*.tfvars', '*.tfstate',
  'id_rsa*', 'id_ed25519*', 'id_ecdsa*', '*.pem', '*.key', '*.pfx', '*.p12', '*.ppk', '*.jks', '*.keystore',
  // Where programs keep their sign-ins.
  '.docker/config.json', '.aws/**', '.ssh/**',
];
const SECRET_PATH = new RegExp(`(^|/)(${SECRET_GLOBS.map((name) => name.replaceAll('.', '\\.').replace(/\*+/g, '[^/]*')).join('|')})$`, 'i');
/** Folders whose files make other programs run things, or hold keys. */
const PROTECTED_FOLDERS = ['.git', '.github', '.husky', '.vscode', '.claude', '.agents', '.codex', '.aws', '.ssh'];
/** A search pattern that climbs out of the folder, or starts from a drive, the root or the home folder. */
const LEAVES_FOLDER = /(^|[\\/{,])\.\.([\\/},]|$)|^([a-z]:|[\\/~])/i;

export function judge({ tool, input }: ToolCall, projectDir: string): Verdict {
  if (tool === 'Read') return judgeFile('Read', input.file_path, input, projectDir);
  if (tool === 'Glob') return judgeFile('Read', input.path, input, projectDir, String(input.pattern ?? ''));
  if (tool === 'Grep') return judgeFile('Read', input.path, input, projectDir, String(input.glob ?? ''));
  if (EDIT_TOOLS.includes(tool)) return judgeFile('Change', input.file_path, input, projectDir);
  if (COMMAND_TOOLS.includes(tool)) return judgeCommand(input, projectDir);
  if (HELPER_TOOLS.includes(tool) && input.isolation) {
    // Such a helper would work in the cloud or in another folder, where this gate cannot see it.
    return { decision: 'deny', title: tool, detail: describe(input), reason: 'Helpers may only work here. Start it without "isolation"' };
  }
  if (HARMLESS_TOOLS.includes(tool) || HELPER_TOOLS.includes(tool)) {
    return { decision: 'allow', title: tool, detail: '', reason: 'Does not touch the PC by itself' };
  }
  return { decision: 'deny', title: tool, detail: describe(input), reason: `The gate has no rule for the tool "${tool}"` };
}

/** A search and a diff cover many files at once, so the ones with secrets are taken out of it. Later patterns win. */
export function withoutSecrets({ tool, input }: ToolCall): Record<string, unknown> {
  if (/\bgit diff\b/.test(String(input.command ?? '')) && partsOf(String(input.command)).every(isSafe)) {
    const left = SECRET_GLOBS.map((name) => `':(exclude,icase,glob)**/${name}'`).join(' ');
    return { ...input, command: String(input.command).replace(/\bgit diff( --\w+)*/g, (diff) => `${diff} -- . ${left}`) };
  }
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

  if (inside === null) return { decision: 'ask', title, detail, secret, care: verb === 'Change', reason: 'It is outside the project folder' };
  if (secret) return { decision: 'ask', title, detail, secret, care: true, reason: 'This file can hold secrets or make other programs run things' };
  if (LEAVES_FOLDER.test(searchPattern)) {
    return { decision: 'ask', title, detail: searchPattern, reason: 'The search reaches outside the project folder' };
  }
  return { decision: 'allow', title, detail, reason: 'Inside the project folder' };
}

/** Commands that are run one after another. */
function partsOf(command: string): string[] {
  return command.split(/&&|;/).map((part) => part.trim());
}

function isSafe(command: string): boolean {
  return !SHELL_SYNTAX.test(command) && SAFE_COMMANDS.some((safe) => safe.test(command));
}

/** A folder of the project can be a link that leads out of it. */
function testsInside(command: string, projectDir: string): boolean {
  const files = /^node --test /i.test(command) ? command.split(' ').slice(2) : [];
  return files.every((file) => pathInside(projectDir, file) !== null);
}

function judgeCommand(input: Record<string, unknown>, projectDir: string): Verdict {
  const command = String(input.command ?? '').trim();
  // It may hold a key, so it is not saved in the history.
  const secret = /key|token|secret|passw/i.test(command) || command.split(/[\s"'`=<>|;&()]+/).some(isProtected) || undefined;
  const base = { title: describeCommand(command), detail: command, secret };
  if (input.dangerouslyDisableSandbox) return { ...base, title: UNKNOWN, decision: 'ask', care: true, reason: 'It asks to run without the sandbox' };
  if (partsOf(command).every((part) => isSafe(part) && testsInside(part, projectDir))) {
    return { ...base, decision: 'allow', reason: 'A known build, test or read-only command' };
  }
  if (base.title === UNKNOWN) {
    return { ...base, decision: 'ask', care: true, reason: 'Tablemates cannot tell what this does. If you are not sure, say no' };
  }
  if (LASTING.test(command)) return { ...base, decision: 'ask', care: true, reason: 'This can be hard to take back' };
  // The title says it all.
  return { ...base, decision: 'ask', command: base.title === RUN_PROGRAM, reason: '' };
}

const UNKNOWN = 'Run a command';
const LASTING = /^(npm publish|git push|rm|del|rmdir|Remove-Item)\b/;
const RUN_PROGRAM = 'Run a program from this project';

/** Commands whose success says something about the work. */
const CHECKS: readonly RegExp[] = [
  ...BUILDS_AND_TESTS,
  /^npx (--no-install )?(vitest run|tsc --noEmit)$/,
  /^((python|py) -m )?(pytest|unittest)( -q)?$/,
];

/** True when the command builds or tests the project, and its result is the result of the whole line. */
export function isCheck(command: string): boolean {
  // After ";", "|", "&" or a new line, the whole can succeed although the test did not.
  const parts = command.split('&&').map((part) => part.trim());
  return !/[;|&\r\n]/.test(parts.join('')) && parts.some((part) => CHECKS.some((check) => check.test(part)));
}

/** What a command does, in words anyone can follow. Only for simple commands whose meaning is certain. */
const MEANINGS: readonly [RegExp, string][] = [
  [/^npm publish\b/, 'Publish this project on npm, where anyone can download it'],
  // Only without options, because those can delete or overwrite.
  [/^git push( origin( [\w/.-]+)?)?$/, 'Send the saved changes to the online repository'],
  [/^git commit( -a?m ("[^"]*"|'[^']*'))?$/, 'Save the changes in Git, on this PC'],
  [/^(npm (install|i|add|ci)|((python|py) (-\d[\d.]* )?-m )?pip install|dotnet add|cargo add)\b/, 'Download ready-made code from the internet'],
  [/^winget install\b/, 'Download and install a program'],
  [/^(rm|del|rmdir|Remove-Item)\b/, 'Delete files'],
  [/^(curl|wget|Invoke-WebRequest) https?:\/\/\S+$/, 'Connect to a website'],
  // A file of the project, without options: those can turn it into something else.
  [/^(node|python|py) (?!.*(node_modules|\.\.))(\.[\\/])?[\w-][\w./\\-]*\.(js|mjs|cjs|ts|py)$/, RUN_PROGRAM],
];

function describeCommand(command: string): string {
  // With shell syntax one line can do several things, so no single sentence would be honest.
  if (/[;&|<>$`(){}\r\n]/.test(command)) return UNKNOWN;
  return MEANINGS.find(([start]) => start.test(command))?.[1] ?? UNKNOWN;
}

/** True for paths, relative to the project, that need a yes from the user. */
export function isProtected(relativePath: string): boolean {
  // Windows ignores dots and spaces at the end of a name, so ".npmrc." can be ".npmrc".
  const parts = relativePath.split(/[\\/]/).filter(Boolean).map((part) => part.replace(/[. ]+$/, '').toLowerCase());
  // A colon gives a file or folder a second name on Windows, such as "notes.txt:x" or ".git::$INDEX_ALLOCATION".
  return parts.some((part) => part.includes(':') || PROTECTED_FOLDERS.includes(part)) || SECRET_PATH.test(parts.join('/'));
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
