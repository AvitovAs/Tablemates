import { useState } from 'react';
import type { AgentInfo } from '@shared/agents';
import type { Settings, SettingsPatch } from '@shared/settings';
import { Button } from '../../ui/Button';
import { Panel } from '../../ui/Panel';
import { useRun } from '../../ui/Toasts';
import { Character } from '../room/Character';
import { AgentForm } from './AgentForm';
import { lockTestWords, statusWords } from './agent-words';
import { LockTestButton } from './LockTestButton';
import { ModelField } from './ModelField';
import { RemoveAgentButton } from './RemoveAgentButton';
import styles from './AgentCard.module.css';

interface Props {
  agent: AgentInfo;
  settings: Settings;
  onEdit: (patch: SettingsPatch) => void;
}

/** One AI: its state in a line, and the rest behind Details. */
export function AgentCard({ agent, settings, onEdit }: Props) {
  const { profile, health, lockTest, canWork, custom } = agent;
  const run = useRun();
  const [editing, setEditing] = useState(false);
  const added = settings.customAgents.find((a) => a.id === profile.id);
  // The setup can install only Antigravity. The other programs are part of this app.
  const setupHelps = !custom && (health.state === 'signed-out' || (health.state === 'missing' && profile.id === 'antigravity'));
  const locked = lockTest !== 'not-needed';

  return (
    <Panel>
      <header className={styles.header}>
        <div className={styles.face}>
          <Character profile={profile} mood={canWork ? 'idle' : 'asleep'} />
        </div>
        <div className={styles.names}>
          <h3 dir="auto">{profile.name}</h3>
          <p className={canWork ? styles.yes : styles.no}>{statusWords(agent)}</p>
        </div>
      </header>
      {setupHelps && (
        <Button small tone="primary" onClick={() => run(() => window.harness.openSetup())}>
          {health.state === 'missing' ? 'Install it' : 'Sign in'}
        </Button>
      )}
      {locked && !canWork && health.state === 'ready' && lockTest !== 'testing' && <LockTestButton agentId={profile.id} name={profile.name} />}
      <details className={styles.details}>
        <summary>Details</summary>
        <dl className={styles.facts}>
          <dt>Made by</dt>
          <dd dir="auto">{profile.vendor}</dd>
          {health.version && (
            <>
              <dt>Version</dt>
              <dd>{health.version}</dd>
            </>
          )}
          <dt>Safety test</dt>
          <dd>{lockTestWords(agent)}</dd>
        </dl>
        {!custom && <ModelField agent={agent} models={settings.models} onChange={(models) => onEdit({ models })} />}
        {locked && canWork && <LockTestButton agentId={profile.id} name={profile.name} />}
        {added &&
          (editing ? (
            <AgentForm
              agent={{ name: added.name, baseUrl: added.baseUrl, model: added.model }}
              action="Save"
              onSave={(next) => window.harness.updateCustomAgent(profile.id, next)}
              onDone={() => setEditing(false)}
            />
          ) : (
            <Button small onClick={() => setEditing(true)}>
              Change
            </Button>
          ))}
        {custom && <RemoveAgentButton agentId={profile.id} name={profile.name} />}
      </details>
    </Panel>
  );
}
