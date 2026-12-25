import { EXECUTOR_AGENT, type AgentId } from './agents';

/** The jobs an AI can hold. To add a role, add an entry here: the screens and the Lead read this list. */

export type RoleId =
  | 'lead'
  | 'planner'
  | 'architect'
  | 'designer'
  | 'coder'
  | 'executor'
  | 'reviewer'
  | 'tester'
  | 'security';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  /** One line, shown on the Team screen and given to the Lead so it can choose well. */
  does: string;
  handsOver: string;
  /** The role's standing instructions. The user can edit a copy of these on the Team screen. */
  instructions: string;
  /** The text of an older version. Settings that still hold it get the new one. */
  formerInstructions?: string;
  /** Agents that hold the role at first: first choice, then fallbacks. */
  defaultAgents: AgentId[];
  enabledByDefault: boolean;
  /** Set for the one role the team cannot do without. Someone always holds it. */
  alwaysOn?: true;
  /** Set when the role belongs to one agent for good. */
  lockedTo?: AgentId;
}

export const ROLES: readonly RoleDefinition[] = [
  {
    id: 'lead',
    name: 'Lead',
    does: 'Reads the team chat, decides who does each job and reports back',
    handsOver: 'Who does what, in the chat',
    instructions:
      'Split the request into the fewest jobs that do it well. Give small requests one or two jobs. Every change to the PC is an executor job.',
    defaultAgents: [EXECUTOR_AGENT],
    enabledByDefault: true,
    alwaysOn: true,
  },
  {
    id: 'planner',
    name: 'Planner',
    does: 'Turns a goal into tasks with a clear definition of done',
    handsOver: 'Task list',
    instructions: 'Write a short, ordered task list. Give each task a definition of done that someone else could check.',
    defaultAgents: ['claude', 'codex'],
    enabledByDefault: true,
  },
  {
    id: 'architect',
    name: 'Architect',
    does: 'Picks the structure and technology, and records why',
    handsOver: 'Short design note',
    instructions: 'Write a short design note: the structure, the technology, the main alternative and why you rejected it.',
    defaultAgents: ['codex', 'claude'],
    enabledByDefault: false,
  },
  {
    id: 'designer',
    name: 'Designer',
    does: 'Proposes screens, layout and visual style',
    handsOver: 'Mockup or UI spec',
    instructions: 'Describe the screen precisely enough to build: layout, sizes, colours, text and every state it can be in.',
    defaultAgents: ['antigravity', 'claude'],
    enabledByDefault: false,
  },
  {
    id: 'coder',
    name: 'Coder',
    does: 'Drafts code for a task without touching the PC',
    handsOver: 'Draft',
    instructions:
      'Put each file under a heading with its path. Give a new file whole. In an existing file, give only the parts that change, with enough lines around them to find the place. Claude will check it and apply it, so explain anything surprising.',
    formerInstructions:
      'Return complete code for every file you change, each under a heading with its path. Claude will check it and apply it, so explain anything surprising.',
    defaultAgents: ['codex', 'antigravity'],
    enabledByDefault: true,
  },
  {
    id: 'executor',
    name: 'Builder',
    does: 'Changes the files on your PC and runs commands and tests',
    handsOver: 'Changes',
    instructions:
      'Check every proposal before you apply it, and reject what is wrong with a reason. Run the tests when there are any. Report what you changed and what you did not verify.',
    defaultAgents: [EXECUTOR_AGENT],
    enabledByDefault: true,
    lockedTo: EXECUTOR_AGENT,
  },
  {
    id: 'reviewer',
    name: 'Reviewer',
    does: 'Looks for bugs and gaps against the definition of done',
    handsOver: 'Review',
    instructions: 'Look for real bugs and missing requirements. Do not ask for changes of taste. Number each fix and say where it is.',
    defaultAgents: ['antigravity', 'codex', 'claude'],
    enabledByDefault: true,
  },
  {
    id: 'tester',
    name: 'Tester',
    does: 'Writes test cases and tries to break the feature',
    handsOver: 'Test plan',
    instructions: 'Write test cases with exact inputs and expected results. Start with the ones most likely to fail.',
    defaultAgents: ['antigravity', 'codex'],
    enabledByDefault: false,
  },
  {
    id: 'security',
    name: 'Security checker',
    does: 'Looks for leaked keys, unsafe input and risky packages',
    handsOver: 'Findings by severity',
    instructions: 'List findings by severity, each with the place, the risk and the smallest fix. Say so plainly if you find nothing.',
    defaultAgents: ['codex', 'antigravity'],
    enabledByDefault: false,
  },
];

export function roleById(id: RoleId): RoleDefinition {
  const role = ROLES.find((r) => r.id === id);
  if (!role) throw new Error(`Unknown role: ${id}`);
  return role;
}
