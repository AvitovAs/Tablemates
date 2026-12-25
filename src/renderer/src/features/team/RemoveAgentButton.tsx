import { useState } from 'react';
import type { AgentId } from '@shared/agents';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';

export function RemoveAgentButton({ agentId, name }: { agentId: AgentId; name: string }) {
  const run = useRun();
  const [asking, setAsking] = useState(false);

  return (
    <div>
      <Button small tone="danger" aria-expanded={asking} onClick={() => setAsking(!asking)}>
        Remove
      </Button>
      {asking && (
        <>
          <p>
            <strong>Remove {name} and its saved key?</strong>
          </p>
          <Button small tone="danger" onClick={() => run(() => window.harness.removeCustomAgent(agentId))}>
            Yes, remove
          </Button>
        </>
      )}
    </div>
  );
}
