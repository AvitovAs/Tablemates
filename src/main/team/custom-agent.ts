import { randomUUID } from 'node:crypto';
import type { AgentProfile } from '@shared/agents';
import type { NewCustomAgent } from '@shared/api';
import type { CustomAgent } from '@shared/settings';

const COLORS = ['#8a3ffc', '#b0305c', '#7a5b00', '#00707a', '#5a5f73'];
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** Checks what the user typed on the "Add an AI" form and turns it into a seat. */
export function newCustomAgent(input: NewCustomAgent, seated: AgentProfile[]): CustomAgent {
  const name = input.name.trim();
  const model = input.model.trim();
  if (!name || name.length > 30) throw new Error('Give the AI a name of up to 30 characters.');
  if (/[@\r\n]/.test(name)) throw new Error('The name cannot contain @.');
  if (seated.some((s) => s.name.toLowerCase() === name.toLowerCase())) throw new Error(`${name} already has a seat.`);
  if (!model) throw new Error('Fill in the model name.');

  return {
    id: `custom-${randomUUID()}`,
    name,
    model,
    baseUrl: checkedAddress(input.baseUrl),
    color: COLORS.find((c) => !seated.some((s) => s.color === c)) ?? '#5a5f73',
  };
}

function checkedAddress(text: string): string {
  const url = URL.canParse(text.trim()) ? new URL(text.trim()) : undefined;
  if (!url || !/^https?:$/.test(url.protocol)) throw new Error('The address must start with https:// or http://localhost.');
  if (url.username || url.password) throw new Error('Put the key in the key box, not in the address.');
  if (url.protocol === 'http:' && !LOCAL_HOSTS.includes(url.hostname)) {
    throw new Error('An address on the internet must start with https://, so that your key stays private.');
  }
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}
