import { request as httpRequest, type ClientRequest, type IncomingMessage } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { ConnectorError } from '../connector';
import { stoppedError } from '../errors';

/**
 * How long a server may send nothing. Node's fetch gives up after five minutes, which a slow local
 * model can need before its first word, so the request is made with node:http, which sets no limit.
 */
const QUIET_MS = 20 * 60_000;

export interface ApiRequest {
  name: string;
  url: string;
  key: string | undefined;
  signal: AbortSignal;
  /** Sent with POST when given, otherwise the request is a GET. */
  body?: unknown;
  quietMs?: number;
}

/**
 * One call to the API, returning all of the answer. A redirect is never followed, because it could
 * carry the key to another server. Errors never repeat what was sent or received.
 */
export function requestText({ name, url, key, signal, body, quietMs = QUIET_MS }: ApiRequest): Promise<string> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  const trimmed = key?.trim();
  if (trimmed) headers.authorization = `Bearer ${trimmed}`;

  return new Promise((resolve, reject) => {
    let late = false;
    let answered = false;
    const fail = () => {
      if (signal.aborted) return reject(stoppedError());
      const what = late ? 'did not answer in time' : answered ? 'broke off its answer' : 'could not be reached';
      reject(new ConnectorError('failed', `${name} ${what}`));
    };
    let call: ClientRequest;
    try {
      const send = url.startsWith('https:') ? httpsRequest : httpRequest;
      call = send(url, { method: body === undefined ? 'GET' : 'POST', headers, signal, agent: false });
    } catch {
      // For example a key with a line break in it.
      return fail();
    }
    call.setTimeout(quietMs, () => {
      late = true;
      call.destroy(new Error('late'));
    });
    call.on('error', fail);
    call.on('response', (response) => {
      answered = true;
      const problem = statusProblem(name, response.statusCode ?? 0);
      if (!problem) return void readAll(response).then(resolve, fail);
      reject(problem);
      call.destroy();
    });
    call.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

async function readAll(response: IncomingMessage): Promise<string> {
  let text = '';
  response.setEncoding('utf8');
  for await (const chunk of response) {
    text += chunk;
    // Some servers keep the connection open after the end of a stream.
    if (/\ndata: ?\[DONE\]/.test(text.slice(-(chunk as string).length - 16))) break;
  }
  return text;
}

function statusProblem(name: string, status: number): ConnectorError | undefined {
  if (status >= 200 && status < 300) return undefined;
  if (status === 401 || status === 403) return new ConnectorError('signed-out', `${name} refused the API key (${status})`);
  if (status === 429) return new ConnectorError('limit', `${name} says its limit is reached (429)`);
  return new ConnectorError('failed', `${name} answered with error ${status}`);
}
