import { NavButton } from './NavButton';
import { SCREENS, type ScreenId } from './screens';
import styles from './Navigation.module.css';

interface Props {
  current: ScreenId;
  demo: boolean;
  onGo: (screen: ScreenId) => void;
  /** Given only on narrow windows, where the chat is hidden until asked for. */
  chat?: { open: boolean; waiting: number; onToggle: () => void };
}

export function Navigation({ current, demo, onGo, chat }: Props) {
  return (
    <nav className={styles.nav} aria-label="Screens">
      {SCREENS.map(({ id, name }) => (
        <NavButton
          key={id}
          icon={id}
          name={name}
          aria-current={current === id ? 'page' : undefined}
          onClick={() => onGo(id)}
        />
      ))}
      <div className={styles.bottom}>
        {chat && (
          <NavButton icon="chat" name="Chat" badge={chat.waiting} aria-expanded={chat.open} onClick={chat.onToggle} />
        )}
        {demo && <p className={styles.demo}>Demo: pretend AIs</p>}
      </div>
    </nav>
  );
}
