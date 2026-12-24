import { Button } from '../../ui/Button';
import type { SettingsDraft } from './use-settings-draft';
import styles from './SaveBar.module.css';

/** Appears at the bottom while there are unsaved changes, and confirms once they are saved. */
export function SaveBar({ draft }: { draft: SettingsDraft }) {
  const { dirty, saved, saving, valid } = draft;
  return (
    <div className={dirty || saved ? styles.bar : 'sr-only'} role="status">
      {dirty ? (
        <>
          <p>{valid ? 'You have unsaved changes' : 'Fill in every limit with a number to save'}</p>
          <Button onClick={draft.discard}>Discard</Button>
          <Button tone="primary" disabled={saving || !valid} onClick={draft.save}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </>
      ) : (
        saved && <p>Saved</p>
      )}
    </div>
  );
}
