import type { ModeId } from '@shared/tasks';
import { compare } from './compare';
import type { Mode } from './mode';
import { roundTable } from './round-table';
import { solo } from './solo';

export type { Answer, ModeWork } from './mode';

export const MODE_RUNNERS: Record<ModeId, Mode> = { solo, compare, 'round-table': roundTable };
