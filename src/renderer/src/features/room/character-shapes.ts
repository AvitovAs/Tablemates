import type { CharacterShape } from '@shared/agents';

export const BODY_PATHS: Record<CharacterShape, string> = {
  hexagon: 'M85 30L138 58V122L85 160L32 122V58Z',
  cloud:
    'M85 26L103 40L126 36L132 58L148 76L138 98L142 124L118 134L85 160L52 134L28 124L32 98L22 76L38 58L44 36L67 40Z',
  bell: 'M85 28C120 28 136 60 140 100L146 160H24L30 100C34 60 50 28 85 28Z',
  blob: 'M88 30C124 26 146 52 140 82C136 102 152 132 122 152C100 166 64 162 46 148C22 128 34 110 28 86C22 56 52 34 88 30Z',
};

export type Mood = 'idle' | 'thinking' | 'waiting' | 'done' | 'failed' | 'asleep';

/** Eye height, where the pupils look (across, down) and the mouth, for each mood. Who waits for you has an open mouth instead of a line. */
export const FACES: Record<Mood, { eye: number; look: [number, number]; mouth: string }> = {
  idle: { eye: 16, look: [0, 77], mouth: 'M72 106Q85 114 98 106' },
  thinking: { eye: 16, look: [5, 69], mouth: 'M76 110H98' },
  waiting: { eye: 20, look: [0, 84], mouth: '' },
  done: { eye: 16, look: [0, 77], mouth: 'M64 102Q85 126 106 102' },
  failed: { eye: 16, look: [0, 82], mouth: 'M70 116Q85 102 100 116' },
  asleep: { eye: 0, look: [0, 76], mouth: 'M79 110H91' },
};
