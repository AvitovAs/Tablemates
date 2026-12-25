import { useState } from 'react';
import type { AgentInfo } from '@shared/agents';
import { isModelName, type Settings } from '@shared/settings';
import styles from './AgentCard.module.css';

interface Props {
  agent: AgentInfo;
  models: Settings['models'];
  onChange: (models: Settings['models']) => void;
}

/** The model of a built-in AI. It is saved when you leave the box, because a new model has to be tested again. */
export function ModelField({ agent, models, onChange }: Props) {
  const { id } = agent.profile;
  const saved = models[id] ?? '';
  const [text, setText] = useState(saved);
  const name = text.trim();
  const valid = !name || isModelName(name);

  const save = () => {
    if (!valid || name === saved) return;
    const { [id]: _old, ...others } = models;
    onChange(name ? { ...others, [id]: name } : others);
  };

  return (
    <label className={styles.model}>
      Model
      <input
        type="text"
        value={text}
        placeholder="Its own choice"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={!valid}
        onChange={(event) => setText(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => event.key === 'Enter' && save()}
      />
      <small>{!valid ? 'That is not a model name.' : name !== saved ? 'Press Enter to save.' : 'Leave it empty for the best one the program picks.'}</small>
    </label>
  );
}
