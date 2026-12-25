import type { ReactNode } from 'react';
import styles from './Panel.module.css';

/** A white card with the blue edge of the conference table. */
export function Panel({ children }: { children: ReactNode }) {
  return <section className={styles.panel}>{children}</section>;
}
