import { parseBlocks, parseInline } from './rich-text';
import styles from './RichText.module.css';

/** Draws message text as React elements, so nothing an AI writes can run as HTML. */
export function RichText({ text }: { text: string }) {
  return (
    <div className={styles.rich}>
      {parseBlocks(text).map((block, i) => {
        if (block.kind === 'code') {
          return (
            <pre key={i} tabIndex={0} dir="ltr">
              {block.text}
            </pre>
          );
        }
        if (block.kind === 'list') {
          const List = block.ordered ? 'ol' : 'ul';
          return (
            <List key={i} dir="auto" start={block.ordered ? block.start : undefined}>
              {block.items.map((item, j) => (
                <li key={j}>
                  <Line text={item} />
                </li>
              ))}
            </List>
          );
        }
        return (
          <p key={i} dir="auto">
            {block.lines.map((line, j) => (
              <span key={j}>
                {j > 0 && <br />}
                <Line text={line.replace(/^#{1,6}\s+/, '')} />
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function Line({ text }: { text: string }) {
  return parseInline(text).map((piece, i) => {
    if (i % 2 === 0) return piece;
    if (piece.startsWith('`')) return <code key={i}>{piece.slice(1, -1)}</code>;
    return <strong key={i}>{piece.slice(2, -2)}</strong>;
  });
}
