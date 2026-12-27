import styles from './Backdrop.module.css';

/** What hangs on the wall beside the screen: a window with the sky of the day or the night, and a shelf. Decoration only. */
export function Backdrop() {
  return (
    <div className={styles.wall} aria-hidden="true">
      <div className={styles.beam} />
      <svg className={styles.window} viewBox="0 0 160 172">
        <rect className={styles.frame} width="160" height="160" rx="26" />
        <svg x="10" y="10" width="140" height="140" viewBox="10 10 140 140">
          <rect className={styles.sky} x="10" y="10" width="140" height="140" rx="18" />
          <circle className={styles.sun} cx="116" cy="46" r="17" />
          <path className={styles.moon} d="M121 30A20 20 0 1 0 134 62A17 17 0 0 1 121 30Z" />
          <path className={styles.cloud} d="M34 72a11 11 0 0 1 3-21a16 16 0 0 1 30-3a12 12 0 0 1 5 24Z" />
          <g className={styles.stars}>
            <circle cx="38" cy="40" r="2.5" />
            <circle cx="66" cy="64" r="2" />
            <circle cx="84" cy="32" r="2" />
            <circle cx="44" cy="88" r="2" />
          </g>
          <path className={styles.farHill} d="M10 122Q48 88 92 116T150 104V132A18 18 0 0 1 132 150H28A18 18 0 0 1 10 132Z" />
          <path className={styles.nearHill} d="M10 138Q60 112 104 132T150 128V132A18 18 0 0 1 132 150H28A18 18 0 0 1 10 134Z" />
        </svg>
        <path className={styles.bars} d="M80 10V150M10 80H150" />
        <rect className={styles.sill} x="-0" y="156" width="160" height="16" rx="8" />
      </svg>
      <svg className={styles.shelf} viewBox="0 0 180 130">
        <path className={styles.leaf} d="M46 72C40 50 22 44 14 30C34 28 48 42 48 62C46 38 54 18 70 10C74 34 64 48 54 72Z" />
        <path className={styles.pot} d="M30 72H70L65 108H35Z" />
        <rect className={styles.potRim} x="26" y="68" width="48" height="11" rx="5" />
        <rect className={styles.bookA} x="92" y="50" width="17" height="58" rx="4" />
        <rect className={styles.bookB} x="111" y="60" width="14" height="48" rx="4" />
        <rect className={styles.bookC} x="127" y="54" width="17" height="54" rx="4" transform="rotate(9 135 108)" />
        <rect className={styles.boardEdge} x="4" y="112" width="172" height="18" rx="7" />
        <rect className={styles.board} x="4" y="106" width="172" height="14" rx="6" />
      </svg>
    </div>
  );
}
