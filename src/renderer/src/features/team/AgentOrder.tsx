import { useRef } from 'react';
import type { AgentId, AgentInfo } from '@shared/agents';
import { useWho } from '../../app/agents-context';
import { AgentOption } from '../../ui/AgentOption';
import { ColorDot } from '../../ui/ColorDot';
import styles from './AgentOrder.module.css';

interface Props {
  role: string;
  /** Someone must always hold this job, so the last AI cannot be taken off. */
  required?: boolean;
  chosen: AgentId[];
  agents: AgentInfo[];
  onChange: (next: AgentId[]) => void;
}

/** Who does a job: first choice, then who steps in if that one can't. */
export function AgentOrder({ role, required, chosen, agents, onChange }: Props) {
  const who = useWho();
  const add = useRef<HTMLSelectElement>(null);
  const takeOff = (id: AgentId) => {
    onChange(chosen.filter((other) => other !== id));
    // The button that was pressed is gone.
    requestAnimationFrame(() => add.current?.focus());
  };
  const unused = agents.filter((a) => !chosen.includes(a.profile.id));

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
            <button
              type="button"
              disabled={required && chosen.length === 1}
              onClick={() => takeOff(id)}
              aria-label={`Take ${who(id).name} off this job`}
            >
              ✕
            </button>
          </li>
        ))}
      </ol>
      {chosen.length === 0 && <p>No one does this job.</p>}
      {unused.length > 0 && (
        <select ref={add} aria-label={`Add an AI to ${role}`} value="" onChange={(event) => onChange([...chosen, event.target.value])}>
          <option value="" disabled>
            Add an AI…
          </option>
          {unused.map((a) => (
            <AgentOption key={a.profile.id} agent={a} />
          ))}
        </select>
      )}
    </div>
  );
}
