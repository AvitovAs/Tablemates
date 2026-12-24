import type { AgentInfo } from '@shared/agents';
import type { RoomState } from '@shared/room-state';
import type { Settings } from '@shared/settings';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { useRun } from '../../ui/Toasts';
import { AddAgentForm } from './AddAgentForm';
import { AgentCard } from './AgentCard';
import { BriefAndLimits } from './BriefAndLimits';
import { ProjectFolder } from './ProjectFolder';
import { RoleList } from './RoleList';
import { SaveBar } from './SaveBar';
import type { SettingsDraft } from './use-settings-draft';
import styles from './TeamScreen.module.css';

interface Props {
  agents: AgentInfo[];
  settings: Settings;
  usage: RoomState['usage'];
  draft: SettingsDraft;
  focusAddForm: boolean;
}

export function TeamScreen({ agents, settings, usage, draft, focusAddForm }: Props) {
  const run = useRun();
  return (
    <Screen title="Team" action={<Button onClick={() => run(() => window.harness.refreshAgents())}>Check the AIs again</Button>}>
      <div className={styles.cards}>
        {agents.map((agent) => (
          <AgentCard key={agent.profile.id} agent={agent} tokens={usage[agent.profile.id]?.tokens ?? 0} />
        ))}
      </div>
      <AddAgentForm focus={focusAddForm} />
      <RoleList roles={draft.values.roles} agents={agents} onChange={(roles) => draft.edit({ roles })} />
      <div className={styles.project}>
        <ProjectFolder path={settings.projectDir} />
        <BriefAndLimits draft={draft} />
      </div>
      <SaveBar draft={draft} />
    </Screen>
  );
}
