import { setTimeout } from 'node:timers/promises';
import { stoppedError } from '../connector';

/** Pretends to work for a moment. */
export async function pause(ms: number, signal: AbortSignal): Promise<void> {
  try {
    await setTimeout(ms, undefined, { signal });
  } catch {
    throw stoppedError();
  }
}
