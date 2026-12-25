import { useState, type FormEvent } from 'react';
import type { NewCustomAgent } from '@shared/api';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import styles from './AgentForm.module.css';

const EMPTY: NewCustomAgent = { name: '', baseUrl: '', model: '', apiKey: '' };

const FIELDS: { key: keyof NewCustomAgent; label: string; type: string; placeholder: string }[] = [
  { key: 'name', label: 'Name', type: 'text', placeholder: 'Local helper' },
  { key: 'baseUrl', label: 'Address', type: 'url', placeholder: 'http://localhost:11434/v1' },
  { key: 'model', label: 'Model', type: 'text', placeholder: 'llama3.2' },
  { key: 'apiKey', label: 'Key, if it needs one', type: 'password', placeholder: '' },
];

interface Props {
  /** The AI to change. Its key is never shown. */
  agent?: Omit<NewCustomAgent, 'apiKey'>;
  action: string;
  onSave: (agent: NewCustomAgent) => Promise<void>;
  onDone: () => void;
}

/** Adds an AI with a text API, or changes one. */
export function AgentForm({ agent, action, onSave, onDone }: Props) {
  const run = useRun();
  const [values, setValues] = useState({ ...EMPTY, ...agent });
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const saved = await run(() => onSave(values));
    setBusy(false);
    if (saved) onDone();
  };

  return (
    <form className={styles.form} onSubmit={save}>
      {FIELDS.map(({ key, label, type, placeholder }) => (
        <label key={key}>
          {label}
          <input
            type={type}
            placeholder={key === 'apiKey' && agent ? 'Empty keeps the saved key' : placeholder}
            required={key !== 'apiKey'}
            autoComplete="off"
            value={values[key]}
            onChange={(event) => setValues({ ...values, [key]: event.target.value })}
          />
        </label>
      ))}
      <Button type="submit" tone="primary" disabled={busy}>
        {busy ? 'Saving…' : action}
      </Button>
    </form>
  );
}
