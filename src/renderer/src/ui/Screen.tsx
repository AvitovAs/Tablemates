import type { ReactNode } from 'react';
import styles from './Screen.module.css';

/** The frame of every screen except the room: a title, an optional action and a scrolling body. */
export function Screen({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1>{title}</h1>
        {action}
      </header>
      {children}
    </div>
  );
}
