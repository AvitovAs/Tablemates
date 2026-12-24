import { useState } from 'react';
import { activeRequest } from '@shared/room-state';
import { ApprovalsScreen } from '../features/approvals/ApprovalsScreen';
import { ChatPanel } from '../features/chat/ChatPanel';
import { HistoryScreen } from '../features/history/HistoryScreen';
import { RoomScreen } from '../features/room/RoomScreen';
import { TasksScreen } from '../features/tasks/TasksScreen';
import { TeamScreen } from '../features/team/TeamScreen';
import { useSettingsDraft } from '../features/team/use-settings-draft';
import { useMediaQuery } from '../ui/use-media-query';
import { Navigation } from './Navigation';
import type { ScreenId } from './screens';
import type { HarnessData } from './use-harness';
import styles from './App.module.css';

/** The loaded app: navigation, the current screen and the team chat beside it. */
export function Shell({ data }: { data: HarnessData }) {
  const { room, records, agents, settings, demo } = data;
  const [screen, setScreen] = useState<ScreenId>('room');
  const [chatOpen, setChatOpen] = useState(false);
  const [wantsNewAgent, setWantsNewAgent] = useState(false);
  const draft = useSettingsDraft(settings);
  const narrow = useMediaQuery('(max-width: 999px)');
  const running = Boolean(activeRequest(room));
  // History shows the past, so the live chat stays out of its way.
  const hasChat = screen !== 'history';

  const go = (next: ScreenId) => {
    setScreen(next);
    setChatOpen(false);
    setWantsNewAgent(false);
  };

  const answerInChat = () => {
    setChatOpen(true);
    requestAnimationFrame(() => document.getElementById('team-message')?.focus());
  };

  return (
    <div className={styles.shell}>
      <Navigation
        demo={demo}
        current={screen}
        onGo={go}
        badges={{
          tasks: room.tasks.filter((t) => t.status === 'waiting').length,
          approvals: room.approvals.length,
        }}
        chat={
          narrow && hasChat
            ? { open: chatOpen, waiting: room.questions.length + room.approvals.length, onToggle: () => setChatOpen(!chatOpen) }
            : undefined
        }
      />

      <main className={styles.main}>
        {screen === 'room' && (
          <RoomScreen
            room={room}
            agents={agents}
            settings={settings}
            onApprovals={() => go('approvals')}
            onAnswer={answerInChat}
            onTeam={() => go('team')}
            onAddAgent={() => {
              go('team');
              setWantsNewAgent(true);
            }}
          />
        )}
        {screen === 'tasks' && <TasksScreen room={room} />}
        {screen === 'team' && (
          <TeamScreen agents={agents} settings={settings} usage={room.usage} draft={draft} focusAddForm={wantsNewAgent} />
        )}
        {screen === 'approvals' && <ApprovalsScreen room={room} />}
        {screen === 'history' && <HistoryScreen records={records} room={room} agents={agents} settings={settings} />}
      </main>

      {/* Stays mounted while hidden, so a half-typed message is not lost. */}
      <div
        className={narrow ? styles.drawer : styles.chat}
        hidden={!hasChat || (narrow && !chatOpen)}
        onKeyDown={(event) => event.key === 'Escape' && setChatOpen(false)}
      >
        <ChatPanel room={room} agents={agents} running={running} onClose={narrow ? () => setChatOpen(false) : undefined} />
      </div>
    </div>
  );
}
