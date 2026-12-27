import type { AgentInfo } from '@shared/agents';
import type { RoleDefinition } from '@shared/roles';
import { withFirst, type RoleSetting } from '@shared/settings';
import { useWho } from '../../app/agents-context';
import { AgentOption } from '../../ui/AgentOption';
import { AgentOrder } from './AgentOrder';
import { RoleInstructions } from './RoleInstructions';
import styles from './RoleRow.module.css';

interface Props {
  role: RoleDefinition;
  /** Also show who takes over and the instructions. */
  detailed: boolean;
  setting: RoleSetting;
  agents: AgentInfo[];
  onChange: (next: RoleSetting) => void;
}

/** One job on one line: who does it, and whether it is used. Fallbacks and instructions are shown on request. */
export function RoleRow({ role, detailed, setting, agents, onChange }: Props) {
  const who = useWho();
  const { lockedTo, alwaysOn } = role;
  const first = setting.agents[0] ?? '';

  return (
    <li className={styles.row}>
      <div className={styles.line}>
        <div className={styles.name}>
          <h3>{role.name}</h3>
          <p>{role.does}</p>
        </div>
        {lockedTo || alwaysOn ? (
          <p className={styles.fixed}>
            <strong>{who(lockedTo ?? first).name}</strong>, {lockedTo ? 'always' : 'set in the chat'}
          </p>
        ) : (
          <select
            className={styles.who}
            aria-label={`Who is ${role.name}`}
            value={first}
            onChange={(event) => onChange({ ...setting, agents: withFirst(setting.agents, event.target.value) })}
          >
            {!first && <option value="">No one</option>}
            {agents.map((a) => (
              <AgentOption key={a.profile.id} agent={a} />
            ))}
          </select>
        )}
        <span className={styles.switch}>
          {!lockedTo && !alwaysOn && (
            <input
              type="checkbox"
              role="switch"
              aria-label={`Use ${role.name}`}
              checked={setting.enabled}
              onChange={(event) => onChange({ ...setting, enabled: event.target.checked })}
            />
          )}
        </span>
      </div>
      {detailed && !lockedTo && (
        <div className={styles.more}>
          <AgentOrder role={role.name} required={alwaysOn} chosen={setting.agents} agents={agents} onChange={(next) => onChange({ ...setting, agents: next })} />
          <RoleInstructions role={role} value={setting.instructions} onChange={(instructions) => onChange({ ...setting, instructions })} />
        </div>
      )}
    </li>
  );
}
