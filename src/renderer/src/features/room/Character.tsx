import { useId } from 'react';
import type { AgentProfile } from '@shared/agents';
import { BODY_PATHS, FACES, type Mood } from './character-shapes';
import styles from './Character.module.css';

interface Props {
  profile: AgentProfile;
  mood: Mood;
  /** Where it looks when it has nothing to do itself: left, right or down at the table. */
  glance?: 'left' | 'right' | 'down';
  /** Only the head, for a small picture next to a name. */
  headOnly?: boolean;
}

const GLANCES = { left: [-6, 2], right: [6, 2], down: [0, 7] } as const;

/** One AI in its chair. Decoration only: the name and state are always written next to it. */
export function Character({ profile, mood, glance, headOnly = false }: Props) {
  const mask = useId();
  const { eye, look, mouth } = FACES[mood];
  const [dx, dy] = glance && (mood === 'idle' || mood === 'done') ? GLANCES[glance] : [0, 0];
  const body = BODY_PATHS[profile.shape];
  return (
    <svg
      className={headOnly ? styles.head : `${styles.character} ${styles[mood] ?? ''}`}
      viewBox={headOnly ? '6 12 158 158' : '0 0 170 180'}
      aria-hidden="true"
    >
      {!headOnly && (
        <>
          <rect className={styles.chairEdge} x="12" y="66" width="146" height="130" rx="38" />
          <rect className={styles.chair} x="12" y="58" width="146" height="130" rx="38" />
        </>
      )}
      <mask id={mask}>
        <path d={body} fill="#fff" stroke="#fff" strokeWidth="16" strokeLinejoin="round" />
      </mask>
      <g mask={`url(#${mask})`}>
        <rect width="170" height="180" fill={profile.color} />
        <path className={styles.light} d={body} />
        <path d={body} fill={profile.color} stroke={profile.color} strokeWidth="16" strokeLinejoin="round" transform="translate(5 8)" />
        <ellipse className={styles.shade} cx="85" cy="184" rx="100" ry="42" />
      </g>
      {mood === 'asleep' ? (
        <path className={styles.line} d="M50 76Q62 86 74 76M96 76Q108 86 120 76" />
      ) : (
        <g className={headOnly ? undefined : styles.eyes}>
          {[62, 108].map((x) => (
            <g key={x}>
              <ellipse className={styles.eye} cx={x} cy="76" rx="14" ry={eye} />
              <g className={styles.look} style={{ transform: `translate(${x + look[0] + dx}px, ${look[1] + dy}px)` }}>
                <circle className={styles.pupil} r="7.5" />
                <circle className={styles.eye} cx="-2.5" cy="-3" r="2.4" />
              </g>
            </g>
          ))}
        </g>
      )}
      {mouth ? <path className={styles.line} d={mouth} /> : <ellipse className={styles.pupil} cx="85" cy="110" rx="7" ry="8" />}
      {!headOnly && (
        <>
          <circle className={styles.eye} cx="85" cy="138" r="15" />
          <text className={styles.letter} x="85" y="144.5">
            {profile.letter}
          </text>
        </>
      )}
    </svg>
  );
}
