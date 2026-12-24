import { ConnectorError } from './connector';

/** A run that says nothing for this long is taken to be stuck, such as one waiting for an answer. */
export const SILENCE_LIMIT_MS = 10 * 60_000;

/** Aborts its signal when nothing has been heard for the given time. */
export function createSilenceWatch(limitMs: number) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), limitMs);
  return {
    signal: abort.signal,
    /** Starts the wait again. */
    heard: (): void => void timer.refresh(),
    stop: (): void => clearTimeout(timer),
  };
}

/** A failure, not a stop: the role's next AI can take over. */
export function silentError(name: string): ConnectorError {
  const minutes = SILENCE_LIMIT_MS / 60_000;
  return new ConnectorError('failed', `${name} went silent for ${minutes} minutes, so it was stopped`);
}
