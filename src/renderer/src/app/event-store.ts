import type { EventRecord } from '@shared/events';
import { applyEvent, type RoomState } from '@shared/room-state';

export interface EventStore {
  records: EventRecord[];
  room: RoomState;
}

/** Adds records in order. A record that is already there (by its number) is skipped. */
export function addRecords<T extends EventStore>(store: T, incoming: readonly EventRecord[]): T {
  let lastSeq = store.records.at(-1)?.seq ?? -Infinity;
  const fresh: EventRecord[] = [];
  for (const record of incoming) {
    if (record.seq <= lastSeq) continue;
    fresh.push(record);
    lastSeq = record.seq;
  }
  if (!fresh.length) return store;
  return { ...store, records: [...store.records, ...fresh], room: fresh.reduce(applyEvent, store.room) };
}
