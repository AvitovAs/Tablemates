import { CodeBlock } from './CodeBlock';
import { parseBlocks, parseInline } from './rich-text';
import styles from './RichText.module.css';

/** Draws message text as React elements, so nothing an AI writes can run as HTML. */
export function RichText({ text, foldCode = false }: { text: string; foldCode?: boolean }) {
  return (
    <div className={styles.rich}>
      {parseBlocks(text).map((block, i) => {
        if (block.kind === 'code') {
          return <CodeBlock key={i} code={block.text} fold={foldCode} />;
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
        if (block.kind === 'table') {
          return (
            // It can be wider than the chat, so it scrolls by itself, also with the keyboard.
            <div key={i} className={styles.table} tabIndex={0}>
              <table dir="auto">
                <thead>
                  <tr>{block.head.map((cell, j) => <th key={j}><Line text={cell} /></th>)}</tr>
                </thead>
                <tbody>
                  {block.rows.map((row, j) => (
                    <tr key={j}>{row.map((cell, k) => <td key={k}><Line text={cell} /></td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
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
