import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '../../ui/Button';
import { useRun } from '../../ui/Toasts';
import { completeMention, matchingNames, mentionAt } from './mentions';
import { MentionList } from './MentionList';
import styles from './Composer.module.css';

/** What was typed before a folder was chosen. It goes along to the first one. */
const NO_PROJECT = 'in:';

interface Props {
  /** Each project keeps its own half-typed message. */
  project: string;
  /** The open question that the next message answers. It gets its own box, so a half-typed message is never sent as an answer. */
  answering?: string;
  /** Text to put in the box, such as a message to try again. */
  refill?: { text: string };
  names: string[];
  placeholder: string;
  /** Shown while the box and the chat are empty. A click puts one in the box. */
  starters: string[];
  /** "Surprise me" puts one of these in the box. */
  surprises: string[];
  /** What the button says. */
  action: string;
  /** While the team works: ends all work. */
  onStop?: () => void;
  /** Called when a question arrives while a message is half typed. */
  onKeepWriting: () => void;
  /** Returns false if the message was not accepted, so it is put back. */
  onSend: (text: string) => Promise<boolean>;
}

/** The message box. Enter sends, Shift+Enter starts a new line, "@" suggests names. */
export function Composer({ project, answering = '', refill, names, placeholder, starters, surprises, action, onStop, onKeepWriting, onSend }: Props) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const message = `in:${project}`;
  const key = answering || message;
  const text = drafts[key] ?? '';
  const change = (at: string, edit: (typed: string) => string) =>
    setDrafts((now) => ({ ...now, [at]: edit(now[at] ?? '') }));
  const setText = (next: string) => change(key, () => next);
  const run = useRun();
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(0);
  const [closed, setClosed] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const mention = closed ? null : mentionAt(text, caret);
  const suggestions = matchingNames(names, mention);
  const chosen = Math.min(active, suggestions.length - 1);

  useLayoutEffect(() => {
    if (answering && drafts[message]?.trim()) onKeepWriting();
    // Only when a question takes the box, not while you type.
  }, [answering]);

  useEffect(() => {
    if (project) setDrafts(({ [NO_PROJECT]: typed, ...rest }) => (typed ? { ...rest, [message]: rest[message] || typed } : rest));
  }, [project]);

  // Ready to type when the app opens.
  useEffect(() => box.current?.focus(), []);

  useEffect(() => {
    if (!refill) return;
    change(message, (typed) => (typed.startsWith(refill.text) ? typed : [refill.text, typed].filter(Boolean).join('\n\n')));
    box.current?.focus();
  }, [refill]);

  const start = (idea: string) => {
    setText(idea);
    box.current?.focus();
  };

  const pick = (name: string) => {
    const next = completeMention(text, mention!, caret, name);
    setText(next.text);
    setCaret(next.caret);
    requestAnimationFrame(() => box.current?.setSelectionRange(next.caret, next.caret));
  };

  /** Puts pasted or dropped pictures in the project, and their names in the message. False when there are none. */
  const addPictures = (data: DataTransfer): boolean => {
    const pictures = [...data.files].filter((file) => /^image\/(png|jpeg)$/.test(file.type));
    if (!pictures.length) return false;
    void run(async () => {
      for (const picture of pictures) {
        const name = await window.harness.savePicture(project, new Uint8Array(await picture.arrayBuffer()));
        change(key, (typed) => `${typed.trimEnd()} (see ${name})`.trimStart());
      }
      box.current?.focus();
    });
    return true;
  };

  const send = async () => {
    const typed = text.trim();
    if (!typed) return;
    setText('');
    // Otherwise a restored message ending in a name would reopen the suggestions.
    setClosed(true);
    if (!(await onSend(typed))) change(key, (now) => now || typed);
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
      className={`${styles.form} ${onStop ? styles.working : ''}`}
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {!text && starters.length > 0 && (
        <div className={styles.starters}>
          {starters.map((starter) => (
            <Button key={starter} small onClick={() => start(starter)}>
              {starter}
            </Button>
          ))}
          <Button small onClick={() => start(surprises[Math.floor(Math.random() * surprises.length)] ?? '')}>
            Surprise me
          </Button>
        </div>
      )}
      {suggestions.length > 0 && <MentionList id="mention-list" names={suggestions} active={chosen} onPick={pick} />}
      <label htmlFor="team-message" className="sr-only">
        {answering ? 'Your answer' : 'Message the team'}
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
        onPaste={(event) => {
          // Copied from a document, text comes with a picture of itself.
          if (!event.clipboardData.getData('text/plain') && addPictures(event.clipboardData)) event.preventDefault();
        }}
        onDrop={(event) => {
          if (addPictures(event.dataTransfer)) event.preventDefault();
        }}
      />
      {onStop && (
        <Button tone="dark" onClick={onStop}>
          Stop
        </Button>
      )}
      <Button type="submit" tone="primary" disabled={!text.trim()}>
        {action}
      </Button>
    </form>
  );
}
