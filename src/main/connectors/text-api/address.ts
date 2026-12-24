import { ConnectorError } from '../connector';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** Keys and messages may travel unencrypted only to this PC itself. */
export function checkedAddress(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new ConnectorError('failed', `"${baseUrl}" is not a web address`);
  }
  const local = url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname);
  if (url.protocol !== 'https:' && !local) {
    throw new ConnectorError('failed', 'The address must start with https://, unless it is on this PC (localhost)');
  }
  return baseUrl.replace(/\/+$/, '');
}
