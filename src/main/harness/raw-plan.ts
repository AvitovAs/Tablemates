import { ROLES } from '@shared/roles';
import { MODES } from '@shared/tasks';
import { asObject } from '../connectors/json';

/** The shape the Lead answers in, and the careful reading of what it actually sent. */

const MAX_JOBS = 12;

const text = { type: 'string' };
const texts = { type: 'array', items: text };

export const PLAN_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'reply', 'jobs'],
  properties: {
    title: text,
    reply: text,
    jobs: {
      type: 'array',
      maxItems: MAX_JOBS,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'title', 'role', 'instructions', 'mode', 'dependsOn', 'reviews', 'files', 'uses'],
        properties: {
          id: text,
          title: text,
          role: { type: 'string', enum: ROLES.filter((r) => r.id !== 'lead').map((r) => r.id) },
          instructions: text,
          mode: { type: 'string', enum: MODES.map((m) => m.id) },
          dependsOn: texts,
          reviews: { type: ['string', 'null'] },
          files: texts,
          uses: texts,
        },
      },
    },
  },
};

export interface Job {
  id: string;
  title: string;
  role: string;
  instructions: string;
  mode: string;
  dependsOn: string[];
  reviews: string | null;
  files: string[];
  /** Results of earlier requests that the job builds on. */
  uses: string[];
}

interface RawPlan {
  title: string;
  reply: string;
  jobs: Job[];
  problems: string[];
}

export function readPlan(raw: unknown): RawPlan {
  const plan = asObject(raw);
  const list = plan.jobs;
  const problems: string[] = [];
  if (!Array.isArray(list)) problems.push('The answer has no "jobs" list.');
  else if (list.length > MAX_JOBS) problems.push(`There are more than ${MAX_JOBS} jobs.`);
  const jobs = Array.isArray(list) ? list.slice(0, MAX_JOBS).map(readJob) : [];
  if (jobs.some((j) => !j.id || !j.title || !j.role)) problems.push('Every job needs an id, a title and a role.');
  return { title: string(plan.title, 80), reply: string(plan.reply, 4000), jobs, problems };
}

function readJob(raw: unknown): Job {
  const job = asObject(raw);
  return {
    id: string(job.id, 60),
    title: string(job.title, 120),
    role: string(job.role, 30),
    instructions: string(job.instructions, 8000),
    mode: string(job.mode, 20) || 'solo',
    dependsOn: strings(job.dependsOn, MAX_JOBS, 60),
    reviews: string(job.reviews, 60) || null,
    files: strings(job.files, 20, 260),
    uses: strings(job.uses, MAX_JOBS, 60),
  };
}

function string(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function strings(value: unknown, count: number, max: number): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => string(v, max)).filter(Boolean).slice(0, count);
}
