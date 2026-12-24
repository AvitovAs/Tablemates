import type { RequestView } from '@shared/room-state';
import { formatTime } from '../../ui/format';
import styles from './RequestList.module.css';

const OUTCOMES = { done: 'Done', failed: 'Failed', stopped: 'Stopped' } as const;

export function RequestList({ requests, onOpen }: { requests: RequestView[]; onOpen: (id: string) => void }) {
  return (
    <ul className={styles.list}>
      {requests.map((request) => (
        <li key={request.id}>
          <button type="button" onClick={() => onOpen(request.id)}>
            <span className={styles.title} dir="auto">
              {request.title}
            </span>
            <span className={styles[request.outcome ?? 'running']}>
              {request.outcome ? OUTCOMES[request.outcome] : 'Running'}
            </span>
            <time>{formatTime(request.startedAt)}</time>
          </button>
        </li>
      ))}
    </ul>
  );
}
