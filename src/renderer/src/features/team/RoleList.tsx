import { useState } from 'react';
import type { AgentInfo } from '@shared/agents';
import { ROLES, type RoleDefinition } from '@shared/roles';
import type { Settings } from '@shared/settings';
import { useWho } from '../../app/agents-context';
import { Button } from '../../ui/Button';
import { Panel } from '../../ui/Panel';
import { RoleRow } from './RoleRow';
import styles from './RoleList.module.css';

export function RoleList({ roles, agents, onChange }: { roles: Settings['roles']; agents: AgentInfo[]; onChange: (next: Settings['roles']) => void }) {
  const who = useWho();
  const coder = roles.coder.agents[0];
  const selfReview = roles.coder.enabled && roles.reviewer.enabled && coder !== undefined && coder === roles.reviewer.agents[0];
  // Decided when the screen opens, so that a job does not jump away when you switch it.
  const [extra] = useState(() => ROLES.filter((r) => !roles[r.id].enabled));

  const [detailed, setDetailed] = useState(false);

  const row = (role: RoleDefinition) => (
    <RoleRow key={role.id} role={role} detailed={detailed} setting={roles[role.id]} agents={agents} onChange={(next) => onChange({ ...roles, [role.id]: next })} />
  );

  return (
    <Panel>
      <div className={styles.head}>
        <h2>Who does what</h2>
        <Button small aria-expanded={detailed} onClick={() => setDetailed(!detailed)}>
          {detailed ? 'Hide the details' : 'Backups and instructions'}
        </Button>
      </div>
      {selfReview && (
        <p className={styles.warning} role="alert">
          {who(coder).name} is the first choice for both Coder and Reviewer. Pick a different reviewer, so no AI checks its own work.
        </p>
      )}
      <ul className={styles.list}>{ROLES.filter((r) => !extra.includes(r)).map(row)}</ul>
      {extra.length > 0 && (
        <details>
          <summary>More jobs ({extra.length})</summary>
          <ul className={styles.list}>{extra.map(row)}</ul>
        </details>
      )}
    </Panel>
  );
}
