import type { Progress } from './connector';

/** What one line from a locked program means. Each AI's parse.ts turns its own format into these. */
export type ParsedLine =
  | { kind: 'progress'; progress: Progress }
  /** A whole message. `final` marks the one the program calls its final answer. */
  | { kind: 'message'; text: string; final: boolean }
  /** A piece of the message being written in the given step. */
  | { kind: 'delta'; step: number; text: string }
  /** The program's own summary of the run, used when no message was seen. */
  | { kind: 'response'; text: string; structured?: unknown }
  | { kind: 'tokens'; tokens: number }
  | { kind: 'completed' }
  | { kind: 'failure'; message: string }
  /** A tool worked in a program that must not have any. */
  | { kind: 'breach'; detail: string };

export const step = (text: string): ParsedLine => ({ kind: 'progress', progress: { kind: 'step', text } });

export const blocked = (detail: string): ParsedLine => ({ kind: 'progress', progress: { kind: 'blocked', detail } });
