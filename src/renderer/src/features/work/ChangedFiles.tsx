import { useState } from 'react';
import { useRun } from '../../ui/Toasts';
import styles from './ChangedFiles.module.css';
import { type DiffLine, linesOf } from './diff-lines';

const SIGNS = { added: '+', removed: '-', same: ' ' };

/** The names of the files a task changed. Each opens to show the changed lines. */
export function ChangedFiles({ taskId, files }: { taskId: string; files: string[] }) {
  return (
    <ul className={styles.files}>
      {files.map((file) => (
        <li key={file}>
          <ChangedFile taskId={taskId} file={file} />
        </li>
      ))}
    </ul>
  );
}

function ChangedFile({ taskId, file }: { taskId: string; file: string }) {
  const run = useRun();
  const [lines, setLines] = useState<DiffLine[]>();

  const load = () => {
    if (!lines) run(async () => setLines(linesOf(await window.harness.changedLines(taskId, file))));
  };

  return (
    <details onToggle={(e) => e.currentTarget.open && load()}>
      <summary>
        <code>{file}</code>
      </summary>
      {lines?.length === 0 && <p>There are no lines to show for this file.</p>}
      {lines && lines.length > 0 && (
        <pre tabIndex={0} dir="ltr">
          {lines.map(({ kind, text }, i) => (
            <div key={i} className={styles[kind]}>
              {SIGNS[kind]} {text}
            </div>
          ))}
        </pre>
      )}
    </details>
  );
}
