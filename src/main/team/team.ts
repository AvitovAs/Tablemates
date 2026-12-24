import { EXECUTOR_AGENT, type AgentHealth, type AgentId, type AgentInfo, type LockTestResult } from '@shared/agents';
import type { NewCustomAgent } from '@shared/api';
import type { CustomAgent, Settings } from '@shared/settings';
import type { Connector } from '../connectors/connector';
import { newCustomAgent } from './custom-agent';

/** Who sits at the table, whether each AI is healthy, and whether its lock has been proven. */
export interface Team {
  list(): AgentInfo[];
  connector(id: AgentId): Connector | undefined;
  /** Checks every program again. Skips the work when the last check is newer than `maxAgeMs`. */
  refresh(maxAgeMs?: number): Promise<void>;
  runLockTest(id: AgentId): Promise<void>;
  /** Takes the seat away until the AI passes the lock test again. */
  breakLock(id: AgentId, detail: string): void;
  addCustom(agent: NewCustomAgent): Promise<void>;
  removeCustom(id: AgentId): void;
}

export interface TeamDeps {
  builtIn: Connector[];
  createCustom(agent: CustomAgent): Connector;
  settings: { get(): Settings; update(change: (settings: Settings) => Settings): Settings };
  secrets: { set(id: string, value: string): void; remove(id: string): void };
  lockTest(connector: Connector, version: string | undefined): Promise<LockTestResult>;
  /** Pretend AIs need no lock test. */
  trusted: boolean;
  onChange(): void;
}

const CHECKING: AgentHealth = { state: 'error', detail: 'Checking this AI…' };

export function createTeam(deps: TeamDeps): Team {
  const health = new Map<AgentId, AgentHealth>();
  const testing = new Set<AgentId>();
  const custom = new Map(deps.settings.get().customAgents.map((a) => [a.id, deps.createCustom(a)]));
  let checkedAt = 0;

  const seats = () => [...deps.builtIn, ...custom.values()];
  const connector = (id: AgentId) => seats().find((c) => c.profile.id === id);

  function describe(seat: Connector): AgentInfo {
    const { profile } = seat;
    const state = health.get(profile.id) ?? CHECKING;
    const exempt = profile.id === EXECUTOR_AGENT || deps.trusted;
    const result = deps.settings.get().lockTests[profile.id];
    const current = result && result.version === state.version ? result : undefined;
    return {
      profile,
      health: state,
      lockTest: exempt ? 'not-needed' : (current ?? 'not-tested'),
      canWork: state.state === 'ready' && (exempt || current?.passed === true),
      custom: custom.has(profile.id),
    };
  }

  async function check(seat: Connector): Promise<void> {
    const result = await seat.checkHealth().catch((e: Error): AgentHealth => ({ state: 'error', detail: e.message }));
    health.set(seat.profile.id, result);
    deps.onChange();
  }

  function saveLockTest(id: AgentId, result: LockTestResult): void {
    deps.settings.update((s) => ({ ...s, lockTests: { ...s.lockTests, [id]: result } }));
    deps.onChange();
  }

  return {
    list: () => seats().map(describe),
    connector,

    async refresh(maxAgeMs = 0) {
      if (Date.now() - checkedAt < maxAgeMs) return;
      await Promise.all(seats().map(check));
      checkedAt = Date.now();
    },

    async runLockTest(id) {
      const seat = connector(id);
      if (!seat || id === EXECUTOR_AGENT) throw new Error('This AI has no lock to test.');
      if (testing.has(id)) throw new Error('This lock test is already running.');
      testing.add(id);
      try {
        await check(seat);
        const state = health.get(id);
        if (state?.state !== 'ready') throw new Error(state?.detail ?? 'This AI is not ready.');
        saveLockTest(id, await deps.lockTest(seat, state.version));
      } finally {
        testing.delete(id);
      }
    },

    breakLock(id, detail) {
      saveLockTest(id, { passed: false, at: new Date().toISOString(), version: health.get(id)?.version, detail });
    },

    async addCustom(input) {
      const agent = newCustomAgent(input, seats().map((s) => s.profile));
      if (input.apiKey) deps.secrets.set(agent.id, input.apiKey);
      deps.settings.update((s) => ({ ...s, customAgents: [...s.customAgents, agent] }));
      const seat = deps.createCustom(agent);
      custom.set(agent.id, seat);
      await check(seat);
    },

    removeCustom(id) {
      if (!custom.delete(id)) throw new Error('Only an AI you added can be removed.');
      deps.secrets.remove(id);
      deps.settings.update((s) => withoutAgent(s, id));
      deps.onChange();
    },
  };
}

function withoutAgent(settings: Settings, id: AgentId): Settings {
  const lockTests = { ...settings.lockTests };
  delete lockTests[id];
  const roles = { ...settings.roles };
  for (const role of Object.keys(roles) as (keyof typeof roles)[]) {
    roles[role] = { ...roles[role], agents: roles[role].agents.filter((a) => a !== id) };
  }
  return { ...settings, lockTests, roles, customAgents: settings.customAgents.filter((a) => a.id !== id) };
}
