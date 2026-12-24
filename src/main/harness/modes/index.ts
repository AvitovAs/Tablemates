import type { ModeId } from '@shared/tasks';
import { compare } from './compare';
import type { Mode } from './mode';
import { pair } from './pair';
import { roundTable } from './round-table';
import { solo } from './solo';

export type { Answer, Mode, ModeWork } from './mode';

export const MODE_RUNNERS: Record<ModeId, Mode> = { solo, pair, compare, 'round-table': roundTable };
