import type { Tried } from '@shared/events';
import { readStep } from './harness/walk';
import type { Act, Done } from './page-hands';

/** A page that the app can use. `errors` are those since the walk began. */
export interface WalkPage {
  act(act: Act): Promise<Done | undefined>;
  /** Closes the page and opens it again, as you would the next day. */
  reopen(): Promise<void>;
  errors(): string[];
  /** Something that the page tried cannot work out of sight, such as opening another page. */
  heldBack(): boolean;
}

const SEE_MS = 3000;
const LOOK_AGAIN_MS = 100;
/** Pages may ignore a second tap that comes faster than a hand can. */
const HAND_MS = 300;
const ALL_MS = 15_000;

const WHY: Record<Exclude<Done, 'ok' | 'absent'>, string> = {
  missing: 'nothing with that name can be seen',
  unclear: 'more than one thing has that name',
  blocked: 'it is covered, switched off or does not take that value',
};

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Does the steps one by one. Only a page that was used and then did not show what it should has "failed".
 * Whatever may be the fault of the steps is "untried": a wrong step must never make a good page look bad.
 */
export async function takeWalk(page: WalkPage, lines: string[], now = Date.now): Promise<Tried> {
  const steps = lines.map(readStep);
  const end = (outcome: Tried['outcome'], at?: number, why?: string): Tried => {
    const stopped = { steps: lines, stoppedAt: at === undefined ? undefined : lines[at] };
    if (outcome === 'failed' && page.heldBack()) return { ...stopped, outcome: 'untried', why: 'the app does not let a page leave, ask or load from the web here' };
    return { ...stopped, outcome, why };
  };
  const until = now() + ALL_MS;
  let used = false;
  let proven = false;
  /** What was already on the page before the last action. */
  let before = new Set<number>();

  const sees = (text: string) => page.act({ do: 'see', text });
  for (const [i, step] of steps.entries()) {
    if (!step) return end('untried', i, 'the step cannot be read');
    if (now() > until) return end('untried', i, 'it took too long');
    if (step.do === 'see') {
      const patience = now() + SEE_MS;
      let done = await sees(step.text);
      while (done === 'absent' && now() < patience) {
        await pause(LOOK_AGAIN_MS);
        done = await sees(step.text);
      }
      const [error] = page.errors();
      if (used && (error || !done)) return end('failed', i, error ?? 'the page hangs');
      if (done !== 'ok') return used ? end('failed', i, 'it did not appear') : end('untried', i, 'it was not there before anything was done');
      if (used && !before.has(i)) proven = true;
      continue;
    }
    if (step.do === 'reopen') {
      await page.reopen();
      continue;
    }
    before = new Set();
    for (let next = i + 1; next < steps.length; next++) {
      const later = steps[next];
      if (later?.do === 'reopen') continue;
      if (later?.do !== 'see') break;
      if ((await sees(later.text)) === 'ok') before.add(next);
    }
    await pause(HAND_MS);
    const done = await page.act(step);
    const [error] = page.errors();
    if (error) return end('failed', i, error);
    if (!done) return end('failed', i, 'the page hangs');
    if (done !== 'ok') return end('untried', i, WHY[done as keyof typeof WHY]);
    used = true;
  }
  return proven ? end('worked') : end('untried', undefined, 'no step shows that something changed');
}
