import styles from './MentionList.module.css';

export function MentionList({ id, names, active, onPick }: { id: string; names: string[]; active: number; onPick: (name: string) => void }) {
  return (
    <ul id={id} className={styles.list} role="listbox" aria-label="AIs you can name">
      {names.map((name, i) => (
        <li
          key={name}
          id={`${id}-${i}`}
          role="option"
          aria-selected={i === active}
          // Keeps the caret in the text box while clicking.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(name)}
        >
          @{name}
        </li>
      ))}
    </ul>
  );
}
