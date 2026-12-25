import { useState } from 'react';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import styles from './CodeBlock.module.css';

/** Code with a Copy button. In the chat it starts closed. */
export function CodeBlock({ code, fold }: { code: string; fold: boolean }) {
  const run = useRun();
  const [copied, setCopied] = useState(false);
  const lines = code.split('\n').length;
  const [open, setOpen] = useState(!fold);

  const copy = async () => setCopied(await run(() => navigator.clipboard.writeText(code)));

  return (
    <div className={styles.block}>
      <div className={styles.bar}>
        <span>{lines === 1 ? '1 line of code' : `${lines} lines of code`}</span>
        {fold && (
          <Button small aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Hide' : 'Show'}
          </Button>
        )}
        {open && (
          <Button small onClick={copy}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        )}
      </div>
      {open && (
        <pre tabIndex={0} dir="ltr">
          {code}
        </pre>
      )}
    </div>
  );
}
