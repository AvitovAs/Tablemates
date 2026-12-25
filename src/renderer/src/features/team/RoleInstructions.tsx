import type { RoleDefinition } from '@shared/roles';
import { Button } from '../../ui/Button';
import styles from './RoleInstructions.module.css';

export function RoleInstructions({ role, value, onChange }: { role: RoleDefinition; value: string; onChange: (next: string) => void }) {
  return (
    <div className={styles.details}>
      <strong>Instructions</strong>
      <textarea
        aria-label={`Instructions for ${role.name}`}
        rows={2}
        dir="auto"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value !== role.instructions && (
        <Button small onClick={() => onChange(role.instructions)}>
          Reset to default
        </Button>
      )}
    </div>
  );
}
