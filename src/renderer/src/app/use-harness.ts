import { useEffect, useState } from 'react';
import type { AgentInfo } from '@shared/agents';
import type { EventRecord } from '@shared/events';
import { emptyRoom } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import { errorMessage } from '../ui/error-message';
import { addRecords, type EventStore } from './event-store';

export interface HarnessData extends EventStore {
  settings: Settings;
  agents: AgentInfo[];
  demo: boolean;
}

/**
 * Loads the snapshot and keeps it up to date.
 * It listens before it asks for the snapshot, and holds what arrives meanwhile, so nothing is lost.
 */
export function useHarness(): { data: HarnessData | null; error: string } {
  const [data, setData] = useState<HarnessData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const api = window.harness;
    if (!api) return setError('The window could not reach the app. Close it and open it again.');

    let alive = true;
    let loaded = false;
    const early: EventRecord[] = [];
    let settings: Settings | undefined;
    let agents: AgentInfo[] | undefined;

    const stopListening = [
      api.onEvent((record) => {
        if (loaded) setData((now) => now && addRecords(now, [record]));
        else early.push(record);
      }),
      api.onSettings((next) => {
        settings = next;
        setData((now) => now && { ...now, settings: next });
      }),
      api.onAgents((next) => {
        agents = next;
        setData((now) => now && { ...now, agents: next });
      }),
    ];

    api.getSnapshot().then(
      (snapshot) => {
        if (!alive) return;
        loaded = true;
        const start: HarnessData = {
          records: [],
          room: emptyRoom(),
          settings: settings ?? snapshot.settings,
          agents: agents ?? snapshot.agents,
          demo: snapshot.demo,
        };
        setData(addRecords(start, [...snapshot.records, ...early]));
      },
      (reason) => alive && setError(errorMessage(reason)),
    );

    return () => {
      alive = false;
      stopListening.forEach((stop) => stop());
    };
  }, []);

  return { data, error };
}
