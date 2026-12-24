import { PassThrough, type Writable } from 'node:stream';

/** An input for a program that hands nothing over until `ready` settles. */
export function heldInput(target: Writable, ready: Promise<void>): Writable {
  const input = new PassThrough();
  // A program that exits early closes its input. That shows up in its exit, not here.
  target.on('error', () => {});
  void ready.then(() => input.pipe(target));
  return input;
}
