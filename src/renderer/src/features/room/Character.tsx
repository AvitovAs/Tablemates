import type { AgentProfile } from '@shared/agents';
import { BODY_PATHS, FACES, type Mood } from './character-shapes';
import styles from './Character.module.css';

/** One AI in its chair. Decoration only: the name and state are always written next to it. */
export function Character({ profile, mood }: { profile: AgentProfile; mood: Mood }) {
  const { eye, look, mouth } = FACES[mood];
  return (
    <svg className={`${styles.character} ${styles[mood] ?? ''}`} viewBox="0 0 170 180" aria-hidden="true">
      <rect className={styles.chair} x="18" y="62" width="134" height="130" rx="34" />
      <path d={BODY_PATHS[profile.shape]} fill={profile.color} stroke={profile.color} strokeWidth="16" strokeLinejoin="round" />
      {mood === 'asleep' ? (
        <path className={styles.line} d="M50 76Q62 86 74 76M96 76Q108 86 120 76" />
      ) : (
        [62, 108].map((x) => (
          <g key={x}>
            <ellipse className={styles.eye} cx={x} cy="76" rx="14" ry={eye} />
            <circle className={styles.pupil} cx={x + look[0]} cy={look[1]} r="7" />
          </g>
        ))
      )}
      <path className={styles.line} d={mouth} />
      <circle className={styles.eye} cx="85" cy="143" r="19" />
      <text className={styles.letter} x="85" y="151">
        {profile.letter}
      </text>
    </svg>
  );
}
