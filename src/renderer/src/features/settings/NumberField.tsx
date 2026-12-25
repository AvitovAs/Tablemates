import { useState } from 'react';
import styles from './SettingsScreen.module.css';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

/** Saves only a number in range. Anything else is marked, and the last good number stays in use. */
export function NumberField({ label, value, min, max, step, onChange }: Props) {
  const [text, setText] = useState(String(value));
  const [wrong, setWrong] = useState(false);

  const type = (next: string, valid: boolean) => {
    setText(next);
    setWrong(!valid || !next);
    if (valid && next) onChange(Number(next));
  };

  return (
    <div>
      <label className={styles.row}>
        {label}
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={text}
          aria-invalid={wrong}
          onChange={(event) => type(event.target.value, event.target.validity.valid)}
        />
      </label>
      {wrong && (
        <p className={styles.wrong} role="alert">
          Use a number from {min} to {max}. Until then, {value} is used.
        </p>
      )}
    </div>
  );
}
