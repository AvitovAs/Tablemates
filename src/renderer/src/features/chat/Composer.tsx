import { useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '../../ui/Button';
import { completeMention, matchingNames, mentionAt } from './mentions';
import { MentionList } from './MentionList';
import styles from './Composer.module.css';

interface Props {
  names: string[];
  placeholder: string;
  /** Why sending is not possible right now. */
  blocked?: string;
  /** Returns false if the message was not accepted, so it is put back. */
  onSend: (text: string) => Promise<boolean>;
}

/** The message box. Enter sends, Shift+Enter starts a new line, "@" suggests names. */
export function Composer({ names, placeholder, blocked, onSend }: Props) {
  const [text, setText] = useState('');
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(0);
  const [closed, setClosed] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const mention = closed ? null : mentionAt(text, caret);
  const suggestions = matchingNames(names, mention);
  const chosen = Math.min(active, suggestions.length - 1);

  const pick = (name: string) => {
    const next = completeMention(text, mention!, caret, name);
    setText(next.text);
    setCaret(next.caret);
    requestAnimationFrame(() => box.current?.setSelectionRange(next.caret, next.caret));
  };

  const send = async () => {
    const message = text.trim();
    if (!message || blocked) return;
    setText('');
    // Otherwise a restored message ending in a name would reopen the suggestions.
    setClosed(true);
    if (!(await onSend(message))) setText((now) => now || message);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // Enter also confirms a word in Hebrew, Japanese and other keyboards.
    if (event.nativeEvent.isComposing) return;
    if (suggestions.length) {
      const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (move) setActive((chosen + move + suggestions.length) % suggestions.length);
      else if (event.key === 'Enter' || event.key === 'Tab') pick(suggestions[chosen]);
      else if (event.key === 'Escape') setClosed(true);
      else return;
      event.preventDefault();
      event.stopPropagation();
    } else if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  };

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {suggestions.length > 0 && <MentionList id="mention-list" names={suggestions} active={chosen} onPick={pick} />}
      <label htmlFor="team-message" className="sr-only">
        Message the team
      </label>
      <textarea
        id="team-message"
        ref={box}
        rows={1}
        dir="auto"
        className={styles.input}
        placeholder={placeholder}
        value={text}
        aria-controls={suggestions.length ? 'mention-list' : undefined}
        aria-activedescendant={suggestions.length ? `mention-list-${chosen}` : undefined}
        onChange={(event) => {
          setText(event.target.value);
          setCaret(event.target.selectionStart);
          setActive(0);
          setClosed(false);
        }}
        onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
        onKeyDown={onKeyDown}
      />
      <Button type="submit" tone="primary" disabled={Boolean(blocked) || !text.trim()}>
        Send
      </Button>
    </form>
  );
}
