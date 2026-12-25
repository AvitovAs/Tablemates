import { useState } from 'react';
import type { AgentInfo } from '@shared/agents';
import type { SettingsEditor } from '../../app/use-settings-editor';
import { Button } from '../../ui/Button';
import { Panel } from '../../ui/Panel';
import { Screen } from '../../ui/Screen';
import { AgentCard } from './AgentCard';
import { AgentForm } from './AgentForm';
import { RoleList } from './RoleList';
import styles from './TeamScreen.module.css';

interface Props {
  agents: AgentInfo[];
  editor: SettingsEditor;
}

/** Who sits at the table and who does which job. Edits save themselves. */
export function TeamScreen({ agents, editor }: Props) {
  const [adding, setAdding] = useState(false);
  const { values, edit } = editor;
  const done = () => {
    setAdding(false);
    // The form that had the cursor is gone.
    document.getElementById('add-ai')?.focus();
  };

  return (
    <Screen
      title="Team"
      action={
        <Button id="add-ai" tone="primary" onClick={() => setAdding(!adding)} aria-expanded={adding}>
          Add an AI
        </Button>
      }
    >
      {adding && (
        <Panel>
          <h2>Add an AI</h2>
          <p>It only receives text and sends text back. It can never touch your PC.</p>
          <AgentForm action="Add to the table" onSave={(agent) => window.harness.addCustomAgent(agent)} onDone={done} />
        </Panel>
      )}
      <div className={styles.cards}>
        {agents.map((agent) => (
          <AgentCard key={agent.profile.id} agent={agent} settings={values} onEdit={edit} />
        ))}
      </div>
      <RoleList roles={values.roles} agents={agents} onChange={(roles) => edit({ roles })} />
    </Screen>
  );
}
