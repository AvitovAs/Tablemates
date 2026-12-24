import type { RoleDefinition } from '@shared/roles';
import { Button } from '../../ui/Button';
import styles from './RoleInstructions.module.css';

export function RoleInstructions({ role, value, onChange }: { role: RoleDefinition; value: string; onChange: (next: string) => void }) {
  return (
    <details className={styles.details}>
      <summary>Instructions</summary>
      <textarea
        aria-label={`Instructions for ${role.name}`}
        rows={5}
        dir="auto"
        value={value}
        readOnly={Boolean(role.lockedTo)}
        onChange={(event) => onChange(event.target.value)}
      />
      {!role.lockedTo && (
        <Button small disabled={value === role.instructions} onClick={() => onChange(role.instructions)}>
          Reset to default
        </Button>
      )}
    </details>
  );
}
