import type { HookCallback, Options } from '@anthropic-ai/claude-agent-sdk';
import { asObject } from '../json';
import { HELPER_TOOLS, type ToolGuard } from './tool-guard';

/** The user may take hours to answer an approval. In seconds. */
const WAIT_FOR_USER = 24 * 60 * 60;

/**
 * Sends every tool call to the guard. The hook sees all calls, also those of helpers. canUseTool is
 * the safety net: whatever the hook did not decide is asked there, so nothing runs by falling through.
 */
export function guardOptions(guard: ToolGuard): Pick<Options, 'hooks' | 'canUseTool' | 'permissionMode'> {
  const before: HookCallback = async (input, toolUseId) => {
    if (input.hook_event_name !== 'PreToolUse') return {};
    const call = { tool: input.tool_name, input: asObject(input.tool_input) };
    const { allowed, reason, input: updatedInput } = await guard.decide(call, toolUseId ?? input.tool_use_id);
    return {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: allowed ? 'allow' : 'deny',
        permissionDecisionReason: reason,
        ...(allowed && updatedInput ? { updatedInput } : {}),
      },
    };
  };
  const after: HookCallback = async (_input, toolUseId) => {
    if (toolUseId) guard.settled(toolUseId);
    return {};
  };
  const helpers = HELPER_TOOLS.join('|');

  return {
    permissionMode: 'default',
    hooks: {
      PreToolUse: [{ hooks: [before], timeout: WAIT_FOR_USER, onFailure: 'block' }],
      PostToolUse: [{ matcher: helpers, hooks: [after] }],
      PostToolUseFailure: [{ matcher: helpers, hooks: [after] }],
    },
    canUseTool: async (tool, input, { toolUseID }) => {
      const { allowed, reason, input: updatedInput = input } = await guard.decide({ tool, input }, toolUseID);
      return allowed ? { behavior: 'allow', updatedInput } : { behavior: 'deny', message: reason };
    },
  };
}
