import { useState } from 'react';
import type { Approval, ApprovalAnswer } from '@shared/events';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import { focusMessage } from '../chat/focus-message';
import styles from './ApprovalCard.module.css';

/** One thing Claude may only do with your OK, shown with the exact command or change. */
export function ApprovalCard({ approval }: { approval: Approval }) {
  const run = useRun();
  const [busy, setBusy] = useState(false);

  const decide = async (answer: ApprovalAnswer) => {
    setBusy(true);
    if (await run(() => window.harness.resolveApproval(approval.id, answer))) focusMessage();
    setBusy(false);
  };

  return (
    <div className={styles.card}>
      <h3 dir="auto">
        Claude wants to: <bdi>{approval.title}</bdi>
      </h3>
      <pre className={styles.detail} tabIndex={0} dir="ltr">
        {approval.detail}
      </pre>
      <p dir="auto">{approval.reason && `${approval.reason}. `}If you say no, Claude goes on without it and tells you.</p>
      <div className={styles.buttons}>
        <Button tone={approval.care ? 'soft' : 'primary'} className={styles.answer} disabled={busy} onClick={() => decide('yes')}>
          Yes
        </Button>
        <Button className={styles.answer} disabled={busy} onClick={() => decide('no')}>
          No
        </Button>
        {approval.repeated && (
          <Button small disabled={busy} onClick={() => decide('again')}>
            Yes, every time until this request ends
          </Button>
        )}
      </div>
    </div>
  );
}
