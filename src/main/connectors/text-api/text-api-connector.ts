import type { AgentHealth, AgentProfile } from '@shared/agents';
import type { CustomAgent } from '@shared/settings';
import { ConnectorError, type Connector, type Turn, type TurnResult } from '../connector';
import { parseJson } from '../json';
import { checkedAddress } from './address';
import { readAnswer } from './answer';
import { requestText } from './request';

const HEALTH_TIMEOUT_MS = 10_000;

export interface TextApiOptions {
  agent: CustomAgent;
  getKey: () => string | undefined;
  /** How long a server may send nothing during a turn. */
  quietMs?: number;
}

/** An AI the user added. It only gets messages: no tools are ever sent, so it has none. */
export function createTextApiConnector(options: TextApiOptions): Connector {
  return {
    profile: profileOf(options.agent),
    hasTools: false,
    checkHealth: () => checkHealth(options),
    run: (turn) => runTurn(options, turn),
  };
}

function profileOf({ id, name, color, baseUrl }: CustomAgent): AgentProfile {
  const vendor = URL.canParse(baseUrl) ? new URL(baseUrl).host : 'Custom';
  return { id, name, vendor, color, letter: name.trim().charAt(0).toUpperCase() || '?', shape: 'blob' };
}

async function runTurn({ agent, getKey, quietMs }: TextApiOptions, turn: Turn): Promise<TurnResult> {
  const format = turn.schema ? `\n\nAnswer with JSON only, fitting this schema:\n${JSON.stringify(turn.schema)}` : '';
  const reply = await requestText({
    name: agent.name,
    url: `${checkedAddress(agent.baseUrl)}/chat/completions`,
    key: getKey(),
    signal: turn.signal,
    quietMs,
    // Streamed, so that a long answer never looks like a silent server.
    body: {
      model: agent.model,
      stream: true,
      stream_options: { include_usage: true },
      messages: [
        { role: 'system', content: turn.system + format },
        { role: 'user', content: turn.prompt },
      ],
    },
  });

  const answer = readAnswer(agent.name, reply);
  const text = answer.text.trim();
  if (!text) throw new ConnectorError('failed', `${agent.name} gave no answer`);
  const structured = turn.schema ? parseJson(text) : undefined;
  if (turn.schema && structured === undefined) {
    throw new ConnectorError('failed', `${agent.name} did not answer in the requested format`);
  }
  return { text, structured, tokens: answer.tokens };
}

async function checkHealth({ agent, getKey }: TextApiOptions): Promise<AgentHealth> {
  try {
    const models = await requestText({
      name: agent.name,
      url: `${checkedAddress(agent.baseUrl)}/models`,
      key: getKey(),
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (parseJson(models) === undefined) return { state: 'error', detail: `${agent.name} did not answer with JSON` };
    return { state: 'ready', detail: 'Connected' };
  } catch (error) {
    const signedOut = error instanceof ConnectorError && error.code === 'signed-out';
    const timedOut = error instanceof ConnectorError && error.code === 'stopped';
    const detail = timedOut ? `${agent.name} did not answer in time` : (error as Error).message;
    return { state: signedOut ? 'signed-out' : 'error', detail };
  }
}
