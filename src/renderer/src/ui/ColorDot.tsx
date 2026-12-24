import styles from './ColorDot.module.css';

/** An AI's colour. Always shown next to its name, never instead of it. */
export function ColorDot({ color }: { color: string }) {
  return <span className={styles.dot} style={{ background: color }} aria-hidden="true" />;
}
