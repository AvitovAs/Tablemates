import { useEffect, useMemo, useState } from 'react';
import { activeRequest, projectTopics, roomOf } from '@shared/room-state';
import { focusMessage } from '../features/chat/focus-message';
import { ChatPanel } from '../features/chat/ChatPanel';
import { RoomScreen } from '../features/room/RoomScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { TeamScreen } from '../features/team/TeamScreen';
import { WorkScreen } from '../features/work/WorkScreen';
import { CHAT_HIDDEN, useMediaQuery } from '../ui/use-media-query';
import { Navigation } from './Navigation';
import { NeedsYou } from './NeedsYou';
import type { ScreenId } from './screens';
import type { HarnessData } from './use-harness';
import { useSettingsEditor } from './use-settings-editor';
import styles from './App.module.css';

/** The loaded app: navigation, the current screen and the team chat beside it. */
export function Shell({ data }: { data: HarnessData }) {
  const { records, agents, demo } = data;
  const editor = useSettingsEditor(data.settings);
  const settings = editor.values;
  const { projectDir } = settings;
  const room = useMemo(() => roomOf(data.room, projectDir), [data.room, projectDir]);
  const topics = useMemo(() => projectTopics(data.room), [data.room]);
  const [screen, setScreen] = useState<ScreenId>('room');
  const [chatOpen, setChatOpen] = useState(false);
  const narrow = useMediaQuery(CHAT_HIDDEN);
  const running = Boolean(activeRequest(room));
  const waiting = room.questions.length + room.approvals.length;

  useEffect(() => {
    document.documentElement.dataset.text = settings.textSize;
  }, [settings.textSize]);

  const go = (next: ScreenId) => {
    setScreen(next);
    setChatOpen(false);
  };

  const answerInChat = () => {
    setChatOpen(true);
    focusMessage();
  };

  const closeChat = () => {
    setChatOpen(false);
    document.querySelector<HTMLElement>('nav [aria-expanded]')?.focus();
  };

  return (
    <div className={styles.shell}>
      <NeedsYou room={room} />
      <Navigation
        demo={demo}
        current={screen}
        onGo={go}
        chat={narrow ? { open: chatOpen, waiting, onToggle: chatOpen ? closeChat : answerInChat } : undefined}
      />

      <main className={styles.main}>
        {screen === 'room' && (
          <RoomScreen
            room={room}
            agents={agents}
            settings={settings}
            chatHidden={narrow}
            running={running}
            onAnswer={answerInChat}
            onTeam={() => go('team')}
          />
        )}
        {screen === 'work' && <WorkScreen records={records} room={room} agents={agents} settings={settings} />}
        {screen === 'team' && <TeamScreen agents={agents} editor={editor} />}
        {screen === 'settings' && <SettingsScreen editor={editor} />}
      </main>

      {/* Stays mounted while hidden, so a half-typed message is not lost. */}
      <div
        className={narrow ? styles.drawer : styles.chat}
        hidden={narrow && !chatOpen}
        onKeyDown={(event) => event.key === 'Escape' && narrow && closeChat()}
      >
        <ChatPanel room={room} agents={agents} running={running} projectTopics={topics} editor={editor} onClose={narrow ? closeChat : undefined} />
      </div>
    </div>
  );
}
