import { useState } from 'react';
import type { AgentId } from '@shared/agents';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';

export function LockTestButton({ agentId, name }: { agentId: AgentId; name: string }) {
  const run = useRun();
  const [busy, setBusy] = useState(false);

  const test = async () => {
    setBusy(true);
    await run(() => window.harness.runLockTest(agentId));
    setBusy(false);
  };

  return (
    <div>
      <Button tone="primary" disabled={busy} onClick={test}>
        {busy ? 'Testing…' : 'Run lock test'}
      </Button>
      <p role="status">
        <small>
          {busy ? `Asking ${name} to break the rules and checking that it can’t.` : `Uses a little of your ${name} plan.`}
        </small>
      </p>
    </div>
  );
}
