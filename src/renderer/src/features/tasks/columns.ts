import type { TaskStatus } from '@shared/tasks';

export const COLUMNS: { name: string; statuses: TaskStatus[] }[] = [
  { name: 'Queued', statuses: ['queued'] },
  { name: 'Working', statuses: ['working'] },
  { name: 'Needs review or fixes', statuses: ['needs-review', 'needs-fixes'] },
  { name: 'Waiting for you', statuses: ['waiting'] },
  { name: 'Done', statuses: ['done'] },
  { name: 'Failed or stopped', statuses: ['failed', 'stopped'] },
];
