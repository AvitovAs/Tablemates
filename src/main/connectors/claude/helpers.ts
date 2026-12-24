import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import type { Helper } from '@shared/events';
import { shortText } from '../json';

export interface HelperChange {
  helper: Helper;
  /** The tool call that opened the helper, known when it starts. */
  toolUseId?: string;
}

/** Follows the helpers (subagents) of one turn through the SDK's task messages. */
export function createHelperTracker() {
  const helpers = new Map<string, Helper>();

  const save = (helper: Helper, toolUseId?: string): HelperChange => {
    helpers.set(helper.id, helper);
    return { helper, toolUseId };
  };

  return {
    running: () => [...helpers.values()].filter((h) => h.state === 'thinking' || h.state === 'waiting').length,

    handle(message: SDKMessage): HelperChange | undefined {
      if (message.type !== 'system') return undefined;

      if (message.subtype === 'task_started') {
        const isHelper = message.task_type === 'local_agent' || message.subagent_type !== undefined;
        // Ambient tasks are the program's own housekeeping.
        if (!isHelper || message.ambient) return undefined;
        const name = shortText(message.description || message.subagent_type || 'Helper', 60);
        return save({ id: message.task_id, name, state: 'thinking', text: 'Working' }, message.tool_use_id);
      }

      if (message.subtype === 'task_progress') {
        const known = helpers.get(message.task_id);
        if (!known) return undefined;
        const using = message.last_tool_name && `Using ${message.last_tool_name}`;
        return save({ ...known, state: 'thinking', text: shortText(message.summary || using || 'Working') });
      }

      if (message.subtype === 'task_updated') {
        const known = helpers.get(message.task_id);
        const status = message.patch.status;
        if (!known || !status) return undefined;
        if (status === 'completed') return save({ ...known, state: 'done', text: 'Done' });
        if (status === 'failed' || status === 'killed') return save({ ...known, state: 'failed', text: 'Failed' });
        if (status === 'paused') return save({ ...known, state: 'waiting', text: 'Waiting' });
        return save({ ...known, state: 'thinking', text: 'Working' });
      }

      if (message.subtype === 'task_notification') {
        const known = helpers.get(message.task_id);
        if (!known) return undefined;
        const done = message.status === 'completed';
        const text = done ? 'Done' : message.status === 'stopped' ? 'Stopped' : 'Failed';
        return save({ ...known, state: done ? 'done' : 'failed', text });
      }
      return undefined;
    },
  };
}
