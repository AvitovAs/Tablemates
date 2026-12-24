import type { Limits } from '@shared/settings';
import { Panel } from '../../ui/Panel';
import type { SettingsDraft } from './use-settings-draft';
import styles from './BriefAndLimits.module.css';

const LIMIT_FIELDS: { key: keyof Limits; label: string; step: number }[] = [
  { key: 'fixRounds', label: 'Rounds of fixes before asking you', step: 1 },
  { key: 'discussionRounds', label: 'Rounds in a discussion', step: 1 },
  { key: 'turnsPerRequest', label: 'AI turns in one request', step: 1 },
  { key: 'claudeUsdPerTurn', label: 'Most Claude may cost per turn ($)', step: 0.5 },
  { key: 'helpers', label: 'Helpers one AI may run at once', step: 1 },
];

export function BriefAndLimits({ draft }: { draft: SettingsDraft }) {
  const { brief, limits } = draft.values;
  return (
    <>
      <Panel>
        <h2>
          <label htmlFor="brief">Shared notes</label>
        </h2>
        <p>Goals and decisions that every AI is told.</p>
        <textarea id="brief" rows={6} dir="auto" value={brief} onChange={(event) => draft.edit({ brief: event.target.value })} />
      </Panel>
      <Panel>
        <h2>Limits</h2>
        {LIMIT_FIELDS.map(({ key, label, step }) => (
          <label key={key} className={styles.limit}>
            {label}
            <input
              type="number"
              min={0}
              step={step}
              value={Number.isNaN(limits[key]) ? '' : limits[key]}
              onChange={(event) => draft.edit({ limits: { ...limits, [key]: event.target.valueAsNumber } })}
            />
          </label>
        ))}
      </Panel>
    </>
  );
}
