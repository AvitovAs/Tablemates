import type { Authorize } from '../../gate/gate';
import type { ToolCall } from '../../gate/policy';

export type Decision = Awaited<ReturnType<Authorize>>;

export interface ToolGuard {
  /** Asked before every tool call, including those made by helpers. */
  decide(call: ToolCall, toolUseId: string): Promise<Decision>;
  /** The helper for this call has been counted elsewhere, or will never run. */
  settled(toolUseId: string): void;
}

export const HELPER_TOOLS = ['Agent', 'Task'];

/** The SDK's own tool for answering in a schema. It only returns data. */
export const ANSWER_TOOL = 'StructuredOutput';

interface ExecutorRules {
  authorize: Authorize;
  maxHelpers: number;
  runningHelpers(): number;
  wantsSchema: boolean;
}

/** The executor's guard: the helper limit, then the execution gate. */
export function executorGuard(rules: ExecutorRules): ToolGuard {
  // Helpers that were allowed but have not reported that they started.
  const starting = new Set<string>();

  return {
    async decide(call, toolUseId) {
      if (call.tool === ANSWER_TOOL && rules.wantsSchema) return { allowed: true, reason: 'The answer itself' };
      const isHelper = HELPER_TOOLS.includes(call.tool);
      if (isHelper) {
        starting.delete(toolUseId);
        if (rules.runningHelpers() + starting.size >= rules.maxHelpers) {
          return { allowed: false, reason: `Only ${rules.maxHelpers} helpers may run at once. Wait for one to finish.` };
        }
        // Counted before asking, so calls made at the same moment cannot all get through.
        starting.add(toolUseId);
      }
      const decision = await askGate(rules.authorize, call);
      if (!decision.allowed) starting.delete(toolUseId);
      return decision;
    },
    settled: (toolUseId) => void starting.delete(toolUseId),
  };
}

/** The guard of a text-only turn: nothing may run. */
export function textOnlyGuard(onBlocked: (detail: string) => void): ToolGuard {
  return {
    async decide({ tool }) {
      if (tool === ANSWER_TOOL) return { allowed: true, reason: 'The answer itself' };
      onBlocked(`tool: ${tool}`);
      return { allowed: false, reason: 'This is a text-only turn: no tools may be used' };
    },
    settled: () => {},
  };
}

async function askGate(authorize: Authorize, call: ToolCall): Promise<Decision> {
  try {
    return await authorize(call);
  } catch (error) {
    return { allowed: false, reason: `The execution gate failed: ${String(error)}` };
  }
}
