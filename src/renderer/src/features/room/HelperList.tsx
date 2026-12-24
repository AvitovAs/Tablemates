import type { Helper } from '@shared/events';
import { SIGN_WORDS, StatusSign } from '../../ui/StatusSign';
import { helperSummary } from './helper-summary';
import styles from './HelperList.module.css';

/** The helpers one AI opened, laid out on the table. */
export function HelperList({ owner, helpers }: { owner: string; helpers: Helper[] }) {
  return (
    <div className={styles.panel}>
      <h3>
        {owner}’s helpers: {helperSummary(helpers)}
      </h3>
      <ul className={styles.list}>
        {helpers.map((helper) => (
          <li key={helper.id}>
            <StatusSign state={helper.state} />
            <div>
              <strong dir="auto">{helper.name}</strong>
              <p dir="auto">{helper.text}</p>
              {helper.state === 'unknown' && <p>{SIGN_WORDS.unknown}</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
