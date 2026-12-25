import { currentNotes, type Limits, type Settings } from '@shared/settings';
import type { SettingsEditor } from '../../app/use-settings-editor';
import { folderName } from '../../ui/format';
import { Panel } from '../../ui/Panel';
import { Screen } from '../../ui/Screen';
import { NumberField } from './NumberField';
import styles from './SettingsScreen.module.css';

/** Everything that is not about one AI. Edits save themselves. */
export function SettingsScreen({ editor }: { editor: SettingsEditor }) {
  const { values, edit } = editor;
  const { projectDir, limits } = values;
  const setLimit = (key: keyof Limits) => (value: number) => edit({ limits: { ...limits, [key]: value } });

  return (
    <Screen title="Settings">
      <div className={styles.columns}>
        <Panel>
          <h2>
            <label htmlFor="notes">Notes for {projectDir ? <bdi>{folderName(projectDir)}</bdi> : 'the project'}</label>
          </h2>
          <p>Goals and decisions that every AI is told in this project.</p>
          <textarea
            id="notes"
            rows={9}
            dir="auto"
            disabled={!projectDir}
            placeholder={projectDir ? 'For example: use plain JavaScript, and keep it in one file.' : 'Choose a project folder first.'}
            value={currentNotes(values)}
            onChange={(event) => projectDir && edit({ notes: { ...values.notes, [projectDir]: event.target.value } })}
          />
        </Panel>
        <Panel>
          <h2>This app</h2>
          <label className={styles.row}>
            Look
            <select value={values.theme} onChange={(event) => edit({ theme: event.target.value as Settings['theme'] })}>
              <option value="system">Same as Windows</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label className={styles.row}>
            Large text
            <input
              type="checkbox"
              role="switch"
              checked={values.textSize === 'large'}
              onChange={(event) => edit({ textSize: event.target.checked ? 'large' : 'normal' })}
            />
          </label>
          <label className={styles.row}>
            Tell me when the team needs me or is done
            <input
              type="checkbox"
              role="switch"
              checked={values.notifications}
              onChange={(event) => edit({ notifications: event.target.checked })}
            />
          </label>
          <details>
            <summary>Limits</summary>
            <NumberField label="AI turns before asking me" value={limits.turnsPerRequest} min={1} max={200} step={1} onChange={setLimit('turnsPerRequest')} />
            <NumberField label="Stop a Claude turn at about ($)" value={limits.claudeUsdPerTurn} min={0.1} max={100} step={0.1} onChange={setLimit('claudeUsdPerTurn')} />
            <p className={styles.note}>The dollars are an estimate of how much work it is. With a Claude plan you are not billed for them.</p>
          </details>
        </Panel>
      </div>
    </Screen>
  );
}
