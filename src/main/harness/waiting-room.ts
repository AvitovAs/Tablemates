import { stopped } from './text';

/** Things waiting for the user, held as promises. Stopping the request rejects them. */

export interface Waiting<T> {
  /**
   * `settled` is called at once, before anything else can happen: with the answer, or with nothing when
   * the signal ended the wait.
   */
  wait(id: string, signal: AbortSignal, settled?: (value?: T) => void): Promise<T>;
  /** False when nothing with this id is waiting. */
  resolve(id: string, value: T): boolean;
}

export interface WaitingRoom {
  questions: Waiting<string>;
  approvals: Waiting<boolean>;
}

export function createWaitingRoom(): WaitingRoom {
  return { questions: createWaiting<string>(), approvals: createWaiting<boolean>() };
}

function createWaiting<T>(): Waiting<T> {
  const pending = new Map<string, (value: T) => void>();
  return {
    wait: (id, signal, settled) =>
      new Promise((resolve, reject) => {
        if (signal.aborted) return reject(stopped());
        const abort = () => {
          pending.delete(id);
          reject(stopped());
          settled?.();
        };
        signal.addEventListener('abort', abort, { once: true });
        pending.set(id, (value) => {
          signal.removeEventListener('abort', abort);
          pending.delete(id);
          resolve(value);
          settled?.(value);
        });
      }),
    resolve(id, value) {
      const answer = pending.get(id);
      answer?.(value);
      return answer !== undefined;
    },
  };
}
