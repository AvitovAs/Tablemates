import type { SDKMessage, SDKResultMessage } from '@anthropic-ai/claude-agent-sdk';
import { ConnectorError, type TurnResult } from '../connector';
import { errorFromMessage } from '../errors';

/** The reason a message gives for a turn that cannot finish, if it gives one. */
export function problemIn(message: SDKMessage): ConnectorError | undefined {
  if (message.type === 'rate_limit_event' && message.rate_limit_info.status === 'rejected') {
    const resetsAt = message.rate_limit_info.resetsAt;
    // The time is given in seconds.
    const when = resetsAt ? ` It resets at ${new Date(resetsAt * 1000).toLocaleString()}.` : '';
    return new ConnectorError('limit', `Claude's usage limit is reached.${when}`);
  }
  if (message.type !== 'assistant' || !message.error) return undefined;
  if (message.error === 'rate_limit' || message.error === 'billing_error') {
    return new ConnectorError('limit', "Claude's usage limit is reached.");
  }
  if (message.error === 'authentication_failed' || message.error === 'oauth_org_not_allowed') {
    return new ConnectorError('signed-out', 'Claude is not signed in. Sign in to Claude and try again.');
  }
  return undefined;
}

/** Turns the SDK's last message into the answer, or throws the reason there is none. */
export function readResult(message: SDKResultMessage, problem?: ConnectorError): TurnResult {
  if (message.subtype === 'success' && !message.is_error) {
    return {
      text: message.result,
      structured: message.structured_output,
      tokens: countTokens(message),
      costUsd: message.total_cost_usd,
    };
  }
  if (message.subtype === 'error_max_budget_usd') {
    throw new ConnectorError('failed', 'Claude stopped: the turn reached its cost limit. You can raise it in the settings.');
  }
  if (problem) throw problem;
  const said = message.subtype === 'success' ? message.result : message.errors.join('; ') || message.subtype;
  throw errorFromMessage(`Claude did not finish: ${said}`);
}

/** All tokens of the turn. modelUsage includes helpers; usage covers only the main thread. */
export function countTokens({ usage, modelUsage }: SDKResultMessage): number {
  const models = Object.values(modelUsage ?? {});
  if (models.length > 0) {
    return models.reduce(
      (sum, m) => sum + m.inputTokens + m.outputTokens + m.cacheCreationInputTokens + m.cacheReadInputTokens,
      0,
    );
  }
  return (
    usage.input_tokens + usage.output_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0)
  );
}
