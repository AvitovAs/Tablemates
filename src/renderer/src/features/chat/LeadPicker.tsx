import type { AgentId, AgentInfo } from '@shared/agents';
import { AgentOption } from '../../ui/AgentOption';
import styles from './ChatPanel.module.css';

interface Props {
  lead: AgentId;
  agents: AgentInfo[];
  disabled: boolean;
  onChange: (id: AgentId) => void;
}

/** Who reads your messages and hands out the work. Work on the PC stays with Claude, whoever leads. */
export function LeadPicker({ lead, agents, disabled, onChange }: Props) {
  return (
    <label className={styles.pick}>
      Led by
      <select value={lead} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {agents.map((a) => (
          <AgentOption key={a.profile.id} agent={a} disabled={!a.canWork && a.profile.id !== lead} />
        ))}
      </select>
    </label>
  );
}
