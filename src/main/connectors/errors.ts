import { ConnectorError } from './connector';

export function stoppedError(): ConnectorError {
  return new ConnectorError('stopped', 'Stopped');
}

/** Sorts an error text from a program into the kinds the harness reacts to. */
export function errorFromMessage(message: string): ConnectorError {
  if (/usage limit|rate.?limit|quota|too many requests|resource.?exhausted|\b429\b/i.test(message)) {
    return new ConnectorError('limit', message);
  }
  if (/\bnot (logged|signed) in\b|\bunauthori[sz]ed\b|\b401\b|\b(log|sign)[ -]?in\b|\bauthentication\b/i.test(message)) {
    return new ConnectorError('signed-out', message);
  }
  return new ConnectorError('failed', message);
}
