import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { NewCustomAgent } from '@shared/api';
import { Button } from '../../ui/Button';
import { Panel } from '../../ui/Panel';
import { useRun } from '../../ui/Toasts';
import styles from './AddAgentForm.module.css';

const EMPTY: NewCustomAgent = { name: '', baseUrl: '', model: '', apiKey: '' };

const FIELDS: { key: keyof NewCustomAgent; label: string; type: string; placeholder: string }[] = [
  { key: 'name', label: 'Name', type: 'text', placeholder: 'Local helper' },
  { key: 'baseUrl', label: 'Address', type: 'url', placeholder: 'http://localhost:11434/v1' },
  { key: 'model', label: 'Model', type: 'text', placeholder: 'llama3.2' },
  { key: 'apiKey', label: 'Key (leave empty for a model on this PC)', type: 'password', placeholder: '' },
];

export function AddAgentForm({ focus }: { focus: boolean }) {
  const run = useRun();
  const [agent, setAgent] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLInputElement>(null);

  // Set when you come here from the empty chair.
  useEffect(() => {
    if (!focus) return;
    first.current?.scrollIntoView({ block: 'center' });
    first.current?.focus({ preventScroll: true });
  }, [focus]);

  const add = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    if (await run(() => window.harness.addCustomAgent(agent))) setAgent(EMPTY);
    setBusy(false);
  };

  return (
    <Panel>
      <h2>Add an AI</h2>
      <p>It only receives text and sends text back. It can never touch your PC.</p>
      <form className={styles.form} onSubmit={add}>
        {FIELDS.map(({ key, label, type, placeholder }, i) => (
          <label key={key}>
            {label}
            <input
              ref={i === 0 ? first : undefined}
              type={type}
              placeholder={placeholder}
              required={key !== 'apiKey'}
              autoComplete="off"
              value={agent[key]}
              onChange={(event) => setAgent({ ...agent, [key]: event.target.value })}
            />
          </label>
        ))}
        <Button type="submit" tone="primary" disabled={busy}>
          {busy ? 'Adding…' : 'Add to the table'}
        </Button>
      </form>
    </Panel>
  );
}
