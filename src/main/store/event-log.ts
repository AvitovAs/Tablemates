import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { EventRecord, HarnessEvent } from '@shared/events';

/** Every event, saved in order. This file is the app's whole history. */
export interface EventLog {
  append(event: HarnessEvent): EventRecord;
  all(): EventRecord[];
  close(): void;
}

export function openEventLog(path: string): EventLog {
  mkdirSync(dirname(path), { recursive: true });
  const db = openOrStartAgain(path);
  const insert = db.prepare('INSERT INTO events (at, body) VALUES (?, ?)');
  const select = db.prepare('SELECT seq, at, body FROM events ORDER BY seq');

  return {
    append(event) {
      const at = new Date().toISOString();
      const { lastInsertRowid } = insert.run(at, JSON.stringify(event));
      return { seq: Number(lastInsertRowid), at, event };
    },
    all: () => select.all().flatMap((row) => readRow(row)),
    close: () => db.close(),
  };
}

/** SQLite's codes for "this file is damaged" and "this file is not a database". */
const DAMAGED: readonly unknown[] = [11, 26];

/**
 * A damaged history is set aside as *.broken, so the app still opens. Any other problem, such as a file
 * that is locked or may not be read, is thrown: that history is fine and must stay where it is.
 */
function openOrStartAgain(path: string): DatabaseSync {
  try {
    return openChecked(path);
  } catch (error) {
    // The low byte is the main code. The rest only says more about it.
    if (!DAMAGED.includes(((error as { errcode?: number }).errcode ?? 0) & 0xff)) throw error;
    setAside(path);
    return openChecked(path);
  }
}

function openChecked(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, body TEXT)');
    // Damage further into the file shows only when every page is read.
    const check = db.prepare('PRAGMA quick_check(1)').get();
    if (check?.quick_check !== 'ok') throw Object.assign(new Error('The history is damaged.'), { errcode: 11 });
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

function setAside(path: string): void {
  // The two files beside a database belong to it, so they move with it.
  for (const suffix of ['', '-wal', '-shm']) {
    rmSync(`${path}.broken${suffix}`, { force: true });
    if (existsSync(`${path}${suffix}`)) renameSync(`${path}${suffix}`, `${path}.broken${suffix}`);
  }
}

/** A row that cannot be read is left out, so one bad line never hides the rest of the history. */
function readRow(row: Record<string, unknown>): EventRecord[] {
  try {
    const event = JSON.parse(String(row.body)) as HarnessEvent | null;
    if (typeof event?.type !== 'string') return [];
    return [{ seq: Number(row.seq), at: String(row.at), event }];
  } catch {
    return [];
  }
}
