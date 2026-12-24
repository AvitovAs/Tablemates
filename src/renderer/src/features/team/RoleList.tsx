import type { AgentInfo } from '@shared/agents';
import { ROLES } from '@shared/roles';
import type { Settings } from '@shared/settings';
import { useWho } from '../../app/agents-context';
import { RoleCard } from './RoleCard';
import styles from './RoleList.module.css';

export function RoleList({ roles, agents, onChange }: { roles: Settings['roles']; agents: AgentInfo[]; onChange: (next: Settings['roles']) => void }) {
  const who = useWho();
  const coder = roles.coder.agents[0];
  const selfReview = roles.coder.enabled && roles.reviewer.enabled && coder !== undefined && coder === roles.reviewer.agents[0];

  return (
    <>
      <h2>Jobs</h2>
      {selfReview && (
        <p className={styles.warning} role="alert">
          {who(coder).name} is the first choice for both Coder and Reviewer. Pick a different reviewer, so no AI checks its own work.
        </p>
      )}
      <div className={styles.grid}>
        {ROLES.map((role) => (
          <RoleCard
            key={role.id}
            role={role}
            setting={roles[role.id]}
            agents={agents}
            onChange={(next) => onChange({ ...roles, [role.id]: next })}
          />
        ))}
      </div>
    </>
  );
}
