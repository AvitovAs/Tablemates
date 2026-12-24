import type { AgentInfo } from '@shared/agents';
import { formatTokens } from '../../ui/format';
import { Panel } from '../../ui/Panel';
import { Character } from '../room/Character';
import { HEALTH_WORDS, lockTestWords } from './agent-words';
import { LockTestButton } from './LockTestButton';
import { RemoveAgentButton } from './RemoveAgentButton';
import styles from './AgentCard.module.css';

export function AgentCard({ agent, tokens }: { agent: AgentInfo; tokens: number }) {
  const { profile, health, lockTest, canWork, custom } = agent;
  return (
    <Panel>
      <header className={styles.header}>
        <div className={styles.face}>
          <Character profile={profile} mood={canWork ? 'idle' : 'asleep'} />
        </div>
        <div className={styles.names}>
          <h3 dir="auto">{profile.name}</h3>
          <p dir="auto">{profile.vendor}</p>
          <p className={canWork ? styles.yes : styles.no}>{canWork ? 'Can take work' : 'Can’t take work yet'}</p>
        </div>
      </header>
      <dl className={styles.facts}>
        <dt>Status</dt>
        <dd>
          <strong>{HEALTH_WORDS[health.state]}.</strong> {health.detail}
        </dd>
        {health.version && (
          <>
            <dt>Version</dt>
            <dd>{health.version}</dd>
          </>
        )}
        <dt>Lock test</dt>
        <dd>{lockTestWords(agent)}</dd>
        <dt>Used</dt>
        <dd>{formatTokens(tokens)}</dd>
      </dl>
      {lockTest !== 'not-needed' && <LockTestButton agentId={profile.id} name={profile.name} />}
      {custom && <RemoveAgentButton agentId={profile.id} name={profile.name} />}
    </Panel>
  );
}
