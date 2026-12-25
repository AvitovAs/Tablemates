import { projectName } from '../../ui/format';
import { useRun } from '../../ui/Toasts';
import styles from './ChatPanel.module.css';

const OTHER = '?other';
const NEW = '?new';

interface Props {
  projectDir: string | null;
  recent: string[];
  topics: Record<string, string>;
  disabled: boolean;
}

/** The folder Claude works in, always in sight. The last few are one click away. */
export function ProjectPicker({ projectDir, recent, topics, disabled }: Props) {
  const run = useRun();

  const choose = (value: string) => {
    if (value === NEW) return run(() => window.harness.createProject());
    return run(() => window.harness.chooseProject(value === OTHER ? undefined : value));
  };

  return (
    <label className={styles.pick}>
      in
      <select value={projectDir ?? ''} title={projectDir ?? undefined} disabled={disabled} onChange={(event) => void choose(event.target.value)}>
        {!projectDir && (
          <option value="" disabled>
            no folder yet
          </option>
        )}
        {recent.map((folder) => (
          <option key={folder} value={folder} title={folder}>
            {projectName(folder, topics[folder])}
          </option>
        ))}
        <option value={OTHER}>Another folder…</option>
        <option value={NEW}>Make a new folder</option>
      </select>
    </label>
  );
}
