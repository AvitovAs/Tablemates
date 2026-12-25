import { useEffect, useRef, type ReactNode } from 'react';
import styles from './Screen.module.css';

/** The frame of every screen except the room: a title, an optional action and a scrolling body. */
export function Screen({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);

  // When what you pressed to get here is gone, the keyboard goes on from the top of this screen.
  useEffect(() => {
    if (document.activeElement === document.body) heading.current?.focus();
  }, []);

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 ref={heading} tabIndex={-1} dir="auto">
          {title}
        </h1>
        {action}
      </header>
      {children}
    </div>
  );
}
