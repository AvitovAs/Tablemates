import type { HTMLAttributes } from 'react';
import styles from './Panel.module.css';

/** A white card with the blue edge of the conference table. */
export function Panel({ className = '', ...rest }: HTMLAttributes<HTMLElement>) {
  return <section className={`${styles.panel} ${className}`} {...rest} />;
}
