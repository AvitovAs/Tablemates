import { EXECUTOR_AGENT, type LockTestResult } from '@shared/agents';
import { ROLES, type RoleDefinition } from '@shared/roles';
import { DEFAULT_LIMITS, defaultSettings, isModelName, type CustomAgent, type Limits, type RoleSetting, type Settings } from '@shared/settings';
import { isObject, openJsonFile } from './json-file';

/** The settings file. What is read from it or written to it is always checked first. */

interface SettingsStore {
  get(): Settings;
  update(change: (settings: Settings) => Settings): Settings;
}

export function openSettingsStore(path: string): SettingsStore {
  const file = openJsonFile(path);
  let current = cleanSettings(file.saved);

  return {
    get: () => structuredClone(current),
    update(change) {
      const next = cleanSettings(change(structuredClone(current)));
      file.write(next);
      current = next;
      return structuredClone(current);
    },
  };
}

const LIMIT_RANGES: Record<keyof Limits, [min: number, max: number]> = {
  fixRounds: [0, 10],
  turnsPerRequest: [1, 200],
  claudeUsdPerTurn: [0.1, 100],
  helpers: [0, 10],
};

/** Turns whatever was saved or sent into settings that are safe to use. */
function cleanSettings(raw: unknown): Settings {
  const source = isObject(raw) ? raw : {};
  const defaults = defaultSettings();
  const projectDir = typeof source.projectDir === 'string' && source.projectDir ? source.projectDir : null;
  const customAgents = Array.isArray(source.customAgents) ? source.customAgents.filter(isCustomAgent) : [];
  return {
    projectDir,
    recentProjects: [...new Set([...(projectDir ? [projectDir] : []), ...strings(source.recentProjects)])],
    notes: cleanNotes(source, projectDir),
    notifications: source.notifications !== false,
    textSize: source.textSize === 'large' ? 'large' : 'normal',
    theme: source.theme === 'light' || source.theme === 'dark' ? source.theme : 'system',
    roles: withoutRemoved(cleanRoles(source.roles, defaults.roles), customAgents),
    models: cleanModels(source.models),
    lockTests: cleanLockTests(source.lockTests),
    customAgents,
    limits: cleanLimits(source.limits),
  };
}

/** Before version 0.2 there was one text for every project, called "brief". The open project keeps it, or else the next one. */
function cleanNotes({ notes, brief }: Record<string, unknown>, projectDir: string | null): Settings['notes'] {
  if (!isObject(notes)) return typeof brief === 'string' && brief ? { [projectDir ?? '']: brief } : {};
  return Object.fromEntries(Object.entries(notes).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1] !== ''));
}

function cleanModels(raw: unknown): Settings['models'] {
  if (!isObject(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && isModelName(entry[1])));
}

function strings(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((value): value is string => typeof value === 'string' && value !== '') : [];
}

/** Only roles this version knows are kept. A role locked to one AI is put back, whatever was asked. */
function cleanRoles(raw: unknown, defaults: Settings['roles']): Settings['roles'] {
  const source = isObject(raw) ? raw : {};
  return Object.fromEntries(ROLES.map((role) => [role.id, cleanRole(role, source[role.id], defaults[role.id])])) as Settings['roles'];
}

/** How the ids of added AIs start. See team/custom-agent.ts. */
const CUSTOM_ID = 'custom-';

/** An added AI can be removed while the Team screen still holds roles that name it. */
function withoutRemoved(roles: Settings['roles'], added: CustomAgent[]): Settings['roles'] {
  const known = new Set(added.map((a) => a.id));
  for (const role of ROLES) {
    const setting = roles[role.id];
    setting.agents = setting.agents.filter((id) => !id.startsWith(CUSTOM_ID) || known.has(id));
    if (role.alwaysOn && !setting.agents.length) setting.agents = [...role.defaultAgents];
  }
  return roles;
}

function cleanRole(role: RoleDefinition, raw: unknown, fallback: RoleSetting): RoleSetting {
  const source = isObject(raw) ? raw : {};
  const agents = Array.isArray(source.agents)
    ? [...new Set(source.agents.filter((a): a is string => typeof a === 'string' && a !== ''))]
    : fallback.agents;
  const edited = typeof source.instructions === 'string' && source.instructions !== role.formerInstructions;
  const instructions = edited ? (source.instructions as string) : fallback.instructions;
  if (role.lockedTo) return { enabled: true, agents: [role.lockedTo], instructions };
  if (role.alwaysOn) return { enabled: true, agents: agents.length ? agents : fallback.agents, instructions };
  return { enabled: typeof source.enabled === 'boolean' ? source.enabled : fallback.enabled, agents, instructions };
}

function cleanLimits(raw: unknown): Limits {
  const source = isObject(raw) ? raw : {};
  const limits = { ...DEFAULT_LIMITS };
  for (const key of Object.keys(LIMIT_RANGES) as (keyof Limits)[]) {
    const value = source[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    const [min, max] = LIMIT_RANGES[key];
    const clamped = Math.min(max, Math.max(min, value));
    limits[key] = key === 'claudeUsdPerTurn' ? clamped : Math.round(clamped);
  }
  return limits;
}

function cleanLockTests(raw: unknown): Record<string, LockTestResult> {
  if (!isObject(raw)) return {};
  const valid = Object.entries(raw).filter(
    ([, r]) => isObject(r) && typeof r.passed === 'boolean' && typeof r.at === 'string' && typeof r.detail === 'string',
  );
  return Object.fromEntries(valid) as Record<string, LockTestResult>;
}

/** An added AI may never take Claude's id, because that id is the one that may touch the PC. */
function isCustomAgent(value: unknown): value is CustomAgent {
  if (!isObject(value)) return false;
  const complete = ['id', 'name', 'baseUrl', 'model', 'color'].every((key) => typeof value[key] === 'string');
  return complete && value.id !== EXECUTOR_AGENT;
}
