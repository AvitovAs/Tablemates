import { ConnectorError } from '../connector';
import { asNumber, asObject, asString, parseJson, type JsonObject } from '../json';

export interface Answer {
  text: string;
  tokens: number;
}

/** Reads a chat answer: a stream of server-sent events, or one plain JSON object. */
export function readAnswer(name: string, body: string): Answer {
  return body.trimStart().startsWith('{') ? readObject(name, body) : readStream(name, body);
}

const failed = (name: string, what: string) => new ConnectorError('failed', `${name} ${what}`);
const notJson = (name: string) => failed(name, 'did not answer with JSON');
const firstChoice = (reply: JsonObject) => asObject(Array.isArray(reply.choices) ? reply.choices[0] : undefined);
const tokensOf = (reply: JsonObject) => asNumber(asObject(reply.usage).total_tokens);

function readObject(name: string, body: string): Answer {
  const parsed = parseJson(body);
  if (parsed === undefined) throw notJson(name);
  const reply = asObject(parsed);
  return { text: asString(asObject(firstChoice(reply).message).content), tokens: tokensOf(reply) };
}

function readStream(name: string, body: string): Answer {
  const events = body.split(/\r?\n/).filter((line) => line.startsWith('data:'));
  if (events.length === 0) throw notJson(name);

  let text = '';
  let tokens = 0;
  let finished = false;
  for (const event of events) {
    const data = event.slice('data:'.length).trim();
    if (data === '[DONE]') {
      finished = true;
      continue;
    }
    const chunk = asObject(parseJson(data));
    if (chunk.error) throw failed(name, 'answered with an error');
    const choice = firstChoice(chunk);
    text += asString(asObject(choice.delta).content);
    finished ||= typeof choice.finish_reason === 'string';
    tokens = tokensOf(chunk) || tokens;
  }
  // Half an answer must not pass for a whole one.
  if (!finished) throw failed(name, 'broke off its answer');
  return { text, tokens };
}
