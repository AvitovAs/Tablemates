import type { AgentId } from '@shared/agents';
import { useWho } from '../../app/agents-context';
import { StatusSign } from '../../ui/StatusSign';
import { Face } from '../room/Face';
import styles from './Message.module.css';

/** Shows that your message arrived, until the first answer to it. */
export function Typing({ agentId }: { agentId: AgentId }) {
  const author = useWho()(agentId);
  return (
    <div className={styles.theirs}>
      <p className={styles.author}>
        <Face who={author} />
        <bdi>{author.name}</bdi>
      </p>
      <div className={styles.body}>
        <StatusSign state="thinking" />
      </div>
    </div>
  );
}
