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
  /** Tests each AI that is new, was updated or got another model. After a failure only the user starts a test. */
  testNewLocks(): Promise<void>;
  /** Takes the seat away until the AI passes the lock test again. */
  breakLock(id: AgentId, detail: string): void;
  addCustom(agent: NewCustomAgent): Promise<void>;
  updateCustom(id: AgentId, agent: NewCustomAgent): Promise<void>;
  removeCustom(id: AgentId): void;
}

interface TeamDeps {
  builtIn: Connector[];
  createCustom(agent: CustomAgent): Connector;
  settings: { get(): Settings; update(change: (settings: Settings) => Settings): Settings };
  secrets: { set(id: string, value: string): void; remove(id: string): void };
  lockTest(connector: Connector, tested: { version?: string; model?: string }): Promise<LockTestResult>;
  /** Pretend AIs need no lock test. */
  trusted: boolean;
  onChange(): void;
}

const CHECKING: AgentHealth = { state: 'error', detail: 'Checking this AI…', checking: true };

export function createTeam(deps: TeamDeps): Team {
  const health = new Map<AgentId, AgentHealth>();
  const testing = new Set<AgentId>();
  const custom = new Map(deps.settings.get().customAgents.map((a) => [a.id, deps.createCustom(a)]));
  let checkedAt = 0;
  let checking: Promise<unknown> | undefined;

  const seats = () => [...deps.builtIn, ...custom.values()];
  const connector = (id: AgentId) => seats().find((c) => c.profile.id === id);

  function describe(seat: Connector): AgentInfo {
    const { profile } = seat;
    const state = health.get(profile.id) ?? CHECKING;
    const exempt = profile.id === EXECUTOR_AGENT || !seat.hasTools || deps.trusted;
    const result = deps.settings.get().lockTests[profile.id];
    const current = result && result.version === state.version && result.model === deps.settings.get().models[profile.id] ? result : undefined;
    return {
      profile,
      health: state,
      lockTest: exempt ? 'not-needed' : testing.has(profile.id) ? 'testing' : (current ?? 'not-tested'),
      canWork: state.state === 'ready' && (exempt || (current?.passed === true && !testing.has(profile.id))),
      custom: custom.has(profile.id),
    };
  }

  async function check(seat: Connector): Promise<void> {
    const result = await seat.checkHealth().catch((e: Error): AgentHealth => ({ state: 'error', detail: e.message }));
    // Its address may have been changed, or the AI removed, while it was being checked.
    if (connector(seat.profile.id) !== seat) return;
    health.set(seat.profile.id, result);
    deps.onChange();
  }

  function saveLockTest(id: AgentId, result: LockTestResult): void {
    deps.settings.update((s) => ({ ...s, lockTests: { ...s.lockTests, [id]: result } }));
    deps.onChange();
  }

  async function test(id: AgentId): Promise<void> {
    const seat = connector(id);
    if (!seat || id === EXECUTOR_AGENT) throw new Error('This AI needs no safety test.');
    if (testing.has(id)) throw new Error('This safety test is already running.');
    testing.add(id);
    try {
      await check(seat);
      const state = health.get(id);
      if (state?.state !== 'ready') throw new Error(state?.detail ?? 'This AI is not ready.');
      saveLockTest(id, await deps.lockTest(seat, { version: state.version, model: deps.settings.get().models[id] }));
    } finally {
      testing.delete(id);
      deps.onChange();
    }
  }

  return {
    list: () => seats().map(describe),
    connector,

    async refresh(maxAgeMs = 0) {
      if (Date.now() - checkedAt < maxAgeMs) return;
      checking ??= Promise.all(seats().map(check)).finally(() => {
        checkedAt = Date.now();
        checking = undefined;
      });
      await checking;
    },

    runLockTest: test,

    async testNewLocks() {
      const { lockTests } = deps.settings.get();
      const untested = seats()
        .map(describe)
        .filter((a) => a.health.state === 'ready' && a.lockTest === 'not-tested' && lockTests[a.profile.id]?.passed !== false);
      const tested = await Promise.all(untested.map((a) => test(a.profile.id).then(() => true, () => false)));
      // The model may have been changed during its test. A test that could not run is not repeated here.
      if (tested.includes(true)) await this.testNewLocks();
    },

    breakLock(id, detail) {
      saveLockTest(id, { passed: false, at: new Date().toISOString(), version: health.get(id)?.version, model: deps.settings.get().models[id], detail });
    },

    async addCustom(input) {
      const agent = newCustomAgent(input, seats().map((s) => s.profile));
      if (input.apiKey) deps.secrets.set(agent.id, input.apiKey);
      deps.settings.update((s) => ({ ...s, customAgents: [...s.customAgents, agent] }));
      const seat = deps.createCustom(agent);
      custom.set(agent.id, seat);
      await check(seat);
    },

    async updateCustom(id, input) {
      const old = deps.settings.get().customAgents.find((a) => a.id === id);
      if (!old) throw new Error('Only an AI you added can be changed.');
      const others = seats().map((s) => s.profile).filter((p) => p.id !== id);
      const agent = { ...newCustomAgent(input, others), id, color: old.color };
      if (input.apiKey) deps.secrets.set(id, input.apiKey);
      // A key belongs to one address, so it is never sent to another.
      else if (agent.baseUrl !== old.baseUrl) deps.secrets.remove(id);
      deps.settings.update((s) => ({ ...s, customAgents: s.customAgents.map((a) => (a.id === id ? agent : a)) }));
      const seat = deps.createCustom(agent);
      custom.set(id, seat);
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
