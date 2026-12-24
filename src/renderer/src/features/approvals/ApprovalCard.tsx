import { useState } from 'react';
import type { Approval } from '@shared/events';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import styles from './ApprovalCard.module.css';

/** One thing Claude may only do with your OK, shown with the exact command or change. */
export function ApprovalCard({ approval, task, compact = false }: { approval: Approval; task?: string; compact?: boolean }) {
  const run = useRun();
  const [busy, setBusy] = useState(false);

  const decide = async (approved: boolean) => {
    setBusy(true);
    await run(() => window.harness.resolveApproval(approval.id, approved));
    setBusy(false);
  };

  return (
    <div className={compact ? styles.compact : styles.card}>
      <h3 dir="auto">{approval.title}</h3>
      {task && <p dir="auto">Task: {task}</p>}
      <p dir="auto">{approval.reason}</p>
      <pre className={styles.detail} tabIndex={0} dir="ltr">
        {approval.detail}
      </pre>
      <div className={styles.buttons}>
        <Button tone="primary" small={compact} disabled={busy} onClick={() => decide(true)}>
          Approve
        </Button>
        <Button tone="danger" small={compact} disabled={busy} onClick={() => decide(false)}>
          Say no
        </Button>
      </div>
    </div>
  );
}
