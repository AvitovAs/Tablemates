import type { AgentInfo } from '@shared/agents';

/** One AI in a drop-down list. */
export function AgentOption({ agent: { profile, canWork }, disabled }: { agent: AgentInfo; disabled?: boolean }) {
  return (
    <option value={profile.id} disabled={disabled}>
      {profile.name}
      {canWork ? '' : ' (can’t work yet)'}
    </option>
  );
}
