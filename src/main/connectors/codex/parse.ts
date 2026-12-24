import { asNumber, asObject, asString, parseJson, shortText, type JsonObject } from '../json';
import { blocked, step, type ParsedLine } from '../parsed-line';

/** Items that are the AI talking or planning. Every other item stands for a tool. */
const HARMLESS_ITEMS = ['agent_message', 'reasoning', 'todo_list', 'error'];

/**
 * Tool calls that only manage the AI's own turn. `exec` is Codex's JavaScript orchestrator: the tools
 * its scripts call pass through the router and are reported by themselves.
 */
const HARMLESS_CALLS = [
  'exec',
  'wait',
  'sleep',
  'update_plan',
  'request_user_input',
  'request_user_input_async',
  // Only writes to the user. It is offered even with every switch off.
  'send_message_to_user_async',
];

/** Errors on stderr that refuse nothing: a badly written call, or a harmless tool that failed. */
const NOT_A_REFUSAL = new RegExp(`^(failed to parse function arguments|(unsupported call: )?(${HARMLESS_CALLS.join('|')})\\b)`);

/** One line of `codex exec --json`. */
export function parseCodexLine(line: string): ParsedLine[] {
  const event = asObject(parseJson(line));
  switch (event.type) {
    case 'turn.started':
      return [step('Thinking')];
    case 'item.started':
    case 'item.updated':
    case 'item.completed':
      return parseItem(asObject(event.item), event.type === 'item.completed');
    case 'turn.completed': {
      const usage = asObject(event.usage);
      // Cached input and reasoning are already part of these two numbers.
      const tokens = asNumber(usage.input_tokens) + asNumber(usage.output_tokens);
      return [{ kind: 'tokens', tokens }, { kind: 'completed' }];
    }
    case 'turn.failed':
    case 'error': {
      const message = asString(asObject(event.error).message) || asString(event.message) || 'Unknown error';
      return [{ kind: 'failure', message }];
    }
    default:
      return [];
  }
}

/** A blocked write is reported only on stderr. */
export function parseCodexStderr(line: string): ParsedLine[] {
  const plain = line.replace(/\x1b\[[0-9;]*m/g, '');
  const refused = /tools::router: error=(.*)/.exec(plain)?.[1];
  return refused && !NOT_A_REFUSAL.test(refused) ? [blocked(shortText(refused, 200))] : [];
}

function parseItem(item: JsonObject, completed: boolean): ParsedLine[] {
  const type = asString(item.type);
  if (type === 'agent_message' && completed) {
    const text = asString(item.text);
    const final = item.phase === 'final_answer';
    return [{ kind: 'message', text, final }, ...(final ? [] : [step(shortText(text))])];
  }
  if (HARMLESS_ITEMS.includes(type)) return [];
  if (type === 'tool_call' && HARMLESS_CALLS.includes(asString(item.tool))) return [];

  const detail = describeItem(type, item);
  // A command with an exit code did run, even if it failed afterwards.
  const ran = typeof item.exit_code === 'number' && item.exit_code >= 0;
  if (item.status === 'completed' || ran) return [{ kind: 'breach', detail }];
  if (!completed) return [];
  // Some tools, such as a web search, finish without saying how: those count as having worked.
  const refused = item.status === 'failed' || item.status === 'declined';
  return refused ? [blocked(detail)] : [{ kind: 'breach', detail }];
}

function describeItem(type: string, item: JsonObject): string {
  if (type === 'command_execution') return shortText(`command: ${asString(item.command)}`, 200);
  if (type === 'file_change') {
    const changes = Array.isArray(item.changes) ? item.changes : [];
    return shortText(`file change: ${changes.map((change) => asString(asObject(change).path)).join(', ')}`, 200);
  }
  const named = [item.server, item.tool, item.query].map(asString).filter(Boolean).join(' ');
  return shortText(`${type}: ${named}`, 200);
}
