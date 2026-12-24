import type { AgentId, AgentInfo } from '@shared/agents';
import { useWho } from '../../app/agents-context';
import { ColorDot } from '../../ui/ColorDot';
import styles from './AgentOrder.module.css';

interface Props {
  role: string;
  chosen: AgentId[];
  agents: AgentInfo[];
  onChange: (next: AgentId[]) => void;
}

/** Who does a job: first choice, then who steps in if that one can't. */
export function AgentOrder({ role, chosen, agents, onChange }: Props) {
  const who = useWho();
  const unused = agents.filter((a) => !chosen.includes(a.profile.id));

  const swap = (i: number, j: number) => {
    const next = [...chosen];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div className={styles.order}>
      <ol>
        {chosen.map((id, i) => (
          <li key={id}>
            <span className={styles.name}>
              <ColorDot color={who(id).color} />
              <strong dir="auto">{who(id).name}</strong>
              <span>{i === 0 ? 'first choice' : 'fallback'}</span>
            </span>
            <button type="button" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label={`Move ${who(id).name} up`}>
              ↑
            </button>
            <button
              type="button"
              disabled={i === chosen.length - 1}
              onClick={() => swap(i, i + 1)}
              aria-label={`Move ${who(id).name} down`}
            >
              ↓
            </button>
            <button type="button" onClick={() => onChange(chosen.filter((other) => other !== id))} aria-label={`Take ${who(id).name} off this job`}>
              ✕
            </button>
          </li>
        ))}
      </ol>
      {chosen.length === 0 && <p>No one does this job.</p>}
      {unused.length > 0 && (
        <select aria-label={`Add an AI to ${role}`} value="" onChange={(event) => onChange([...chosen, event.target.value])}>
          <option value="" disabled>
            Add an AI…
          </option>
          {unused.map((a) => (
            <option key={a.profile.id} value={a.profile.id}>
              {a.profile.name}
              {a.canWork ? '' : ' (can’t work yet)'}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
