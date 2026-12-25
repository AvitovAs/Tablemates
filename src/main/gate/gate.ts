import type { Approval } from '@shared/events';
import { judge, type ToolCall, withoutSecrets } from './policy';

/** `input` is what the tool may run with. When it is missing, the call runs as it was asked. */
export type Authorize = (call: ToolCall) => Promise<{ allowed: boolean; reason: string; input?: Record<string, unknown> }>;

interface GateContext {
  projectDir: string;
  requestId: string;
  taskId: string;
  /** Shows the approval to the user and waits, for as long as it takes, for a yes or a no. */
  askUser(approval: Omit<Approval, 'id'>): Promise<boolean>;
}

/** The only path from an AI to files and commands. The harness opens it for executor tasks only. */
export function openGate(context: GateContext): Authorize {
  return async (call) => {
    const verdict = judge(call, context.projectDir);
    if (verdict.decision === 'deny') return { allowed: false, reason: verdict.reason };
    if (verdict.decision === 'allow') return { allowed: true, reason: verdict.reason, input: withoutSecrets(call) };

    const { title, detail, reason, secret, command, care } = verdict;
    const { requestId, taskId } = context;
    const approved = await context.askUser({ requestId, taskId, title, detail, reason, ...(secret ? { secret } : {}), ...(command ? { command } : {}), ...(care ? { care } : {}) });
    if (!approved) return { allowed: false, reason: 'The user said no' };
    // A yes to a whole folder is not a yes to the secrets in it.
    return { allowed: true, reason: 'The user approved it', input: secret ? call.input : withoutSecrets(call) };
  };
}
