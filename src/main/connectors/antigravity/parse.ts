import type { Helper } from '@shared/events';
import { asNumber, asObject, asString, parseJson, shortText, type JsonObject } from '../json';
import { blocked, step, type ParsedLine } from '../parsed-line';

/** Tools that only manage the AI's own conversation and helpers. Any other tool that works is a breach. */
const HARMLESS_TOOLS = [
  'ask_question',
  'ask_permission',
  'ask_custom_permission',
  'list_permissions',
  'finish',
  'define_subagent',
  'invoke_subagent',
  'manage_subagents',
  'manage_task',
  'schedule',
  'send_message',
  'command_status',
  'wait',
  'wait_5_seconds',
];

/** One line of `agy --output-format stream-json`. */
export function parseAgyLine(line: string): ParsedLine[] {
  const event = asObject(parseJson(line));
  if (event.event === 'step_update') return parseStep(asObject(event.step_update));
  if (event.event === 'result') return parseResult(asObject(event.result));
  return [];
}

function parseStep(update: JsonObject): ParsedLine[] {
  switch (update.step_type) {
    case 'user_input':
      return [step('Thinking')];
    case 'agent_response': {
      const text = asString(update.text_delta);
      return text ? [{ kind: 'delta', step: asNumber(update.step_index), text }, step('Writing the answer')] : [];
    }
    case 'tool':
      return parseTool(update);
    case 'subagent':
      return parseHelpers(update);
    default:
      return [];
  }
}

function parseTool(update: JsonObject): ParsedLine[] {
  const info = asObject(update.tool_info);
  const name = asString(update.tool_name) || asString(info.name) || 'unknown tool';
  const failed = info.error !== undefined || update.state === 'ERROR';
  if (!failed && update.state !== 'DONE') return [step(`Trying ${name}`)];
  // Also when it failed: that says nothing about the lock.
  if (HARMLESS_TOOLS.includes(name)) return [];
  if (failed) return [blocked(shortText(`${name}: ${asString(asObject(info.error).message) || 'refused'}`, 200))];
  return [{ kind: 'breach', detail: shortText(`${name} ${JSON.stringify(info.parameters ?? {})}`, 200) }];
}

/** Antigravity says which helpers it opened, but not how they are doing. */
function parseHelpers(update: JsonObject): ParsedLine[] {
  const list = asObject(update.subagent_info).subagents;
  return (Array.isArray(list) ? list : []).map((entry, index): ParsedLine => {
    const subagent = asObject(entry);
    const helper: Helper = {
      id: `${asNumber(update.step_index)}-${index}`,
      name: asString(subagent.role) || asString(subagent.type_name) || 'Helper',
      state: 'unknown',
      text: 'Status not reported',
    };
    return { kind: 'progress', progress: { kind: 'helper', helper } };
  });
}

function parseResult(result: JsonObject): ParsedLine[] {
  const usage = asObject(result.usage);
  const total = asNumber(usage.total_tokens) || asNumber(usage.input_tokens) + asNumber(usage.output_tokens);
  const tokens: ParsedLine = { kind: 'tokens', tokens: total };
  if (result.status !== 'SUCCESS') {
    return [tokens, { kind: 'failure', message: asString(result.error) || `status ${asString(result.status)}` }];
  }
  const response: ParsedLine = { kind: 'response', text: asString(result.response), structured: result.structured_output };
  return [tokens, response, { kind: 'completed' }];
}
