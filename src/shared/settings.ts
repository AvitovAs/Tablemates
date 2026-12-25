import type { AgentId, LockTestResult } from './agents';
import { ROLES, type RoleId } from './roles';

export interface RoleSetting {
  enabled: boolean;
  /** First choice, then fallbacks. */
  agents: AgentId[];
  instructions: string;
}

/** An AI the user added by hand. It is reached over a text API, so it has no tools at all. */
export interface CustomAgent {
  id: AgentId;
  name: string;
  /** An OpenAI-compatible address, such as http://localhost:11434/v1 for Ollama. */
  baseUrl: string;
  model: string;
  color: string;
}

export interface Limits {
  /** After this many rounds of fixes, the task stops and asks the user. */
  fixRounds: number;
  /** AI turns in one request, over all AIs. */
  turnsPerRequest: number;
  /** Claude stops a single turn when its estimated cost passes this. */
  claudeUsdPerTurn: number;
  /** Helper agents one AI may run at once. */
  helpers: number;
}

export interface Settings {
  projectDir: string | null;
  /** The last project folders, newest first. The open one is the first. */
  recentProjects: string[];
  /** Goals and decisions that every AI receives, for each project folder. */
  notes: Record<string, string>;
  /** Windows notifications when the team needs you or is done, while the window is not in front. */
  notifications: boolean;
  textSize: 'normal' | 'large';
  /** 'system' follows Windows. */
  theme: 'system' | 'light' | 'dark';
  roles: Record<RoleId, RoleSetting>;
  /** The model to use for a built-in AI. One that is not listed uses the program's own choice. */
  models: Record<AgentId, string>;
  lockTests: Record<AgentId, LockTestResult>;
  customAgents: CustomAgent[];
  limits: Limits;
}

export const DEFAULT_LIMITS: Limits = {
  fixRounds: 3,
  turnsPerRequest: 25,
  claudeUsdPerTurn: 3,
  helpers: 3,
};

export function defaultSettings(): Settings {
  const roles = Object.fromEntries(
    ROLES.map((r) => [r.id, { enabled: r.enabledByDefault, agents: [...r.defaultAgents], instructions: r.instructions }]),
  ) as Record<RoleId, RoleSetting>;
  return {
    projectDir: null,
    recentProjects: [],
    notes: {},
    notifications: true,
    textSize: 'normal',
    theme: 'system',
    roles,
    models: {},
    lockTests: {},
    customAgents: [],
    limits: { ...DEFAULT_LIMITS },
  };
}

/** The same AIs with another first choice. The old one becomes the first fallback. */
export function withFirst(agents: AgentId[], id: AgentId): AgentId[] {
  return [id, ...agents.filter((a) => a !== id)];
}

/** The notes for the open project. */
export function currentNotes({ projectDir, notes }: Settings): string {
  return (projectDir && notes[projectDir]) || '';
}

/** A model becomes a program argument, so it may never look like an option. */
export function isModelName(text: string): boolean {
  return /^[a-z0-9][\w.:/[\] ()-]{0,79}$/i.test(text);
}

const RECENT_PROJECTS = 5;

/** The same settings with another project open. */
export function withProject(settings: Settings, folder: string): Settings {
  const recentProjects = [folder, ...settings.recentProjects.filter((other) => other !== folder)].slice(0, RECENT_PROJECTS);
  // Notes from an old version, saved before any project was open.
  const { '': loose, ...notes } = settings.notes;
  if (loose) notes[folder] ??= loose;
  return { ...settings, projectDir: folder, recentProjects, notes };
}

/** The parts of the settings the window may change. Folders and lock results are left out on purpose. */
export type SettingsPatch = Partial<Pick<Settings, 'notes' | 'roles' | 'models' | 'limits' | 'notifications' | 'textSize' | 'theme'>>;
