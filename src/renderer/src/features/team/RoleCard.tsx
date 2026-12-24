import type { AgentInfo } from '@shared/agents';
import type { RoleDefinition } from '@shared/roles';
import type { RoleSetting } from '@shared/settings';
import { useWho } from '../../app/agents-context';
import { Panel } from '../../ui/Panel';
import { AgentOrder } from './AgentOrder';
import { RoleInstructions } from './RoleInstructions';
import styles from './RoleCard.module.css';

interface Props {
  role: RoleDefinition;
  setting: RoleSetting;
  agents: AgentInfo[];
  onChange: (next: RoleSetting) => void;
}

export function RoleCard({ role, setting, agents, onChange }: Props) {
  const who = useWho();
  const locked = role.lockedTo;

  return (
    <Panel>
      <header className={styles.header}>
        <h3>{role.name}</h3>
        {locked ? (
          <span className={styles.locked}>{who(locked).name}, locked</span>
        ) : (
          <label className={styles.switch}>
            <input
              type="checkbox"
              role="switch"
              checked={setting.enabled}
              onChange={(event) => onChange({ ...setting, enabled: event.target.checked })}
            />
            {setting.enabled ? 'On' : 'Off'}
            <span className="sr-only">: {role.name}</span>
          </label>
        )}
      </header>
      <p className={styles.does}>{role.does}</p>
      {!locked && (
        <AgentOrder role={role.name} chosen={setting.agents} agents={agents} onChange={(next) => onChange({ ...setting, agents: next })} />
      )}
      <RoleInstructions role={role} value={setting.instructions} onChange={(instructions) => onChange({ ...setting, instructions })} />
    </Panel>
  );
}
