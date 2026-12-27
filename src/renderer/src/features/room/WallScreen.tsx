import { EXECUTOR_AGENT } from '@shared/agents';
import type { RequestView, TaskView } from '@shared/room-state';
import { useAgents, useWho, type Who } from '../../app/agents-context';
import { formatDuration } from '../../ui/format';
import { useNow } from '../../ui/use-now';
import { lastChecks } from '../work/changes';
import styles from './WallScreen.module.css';

const OUTCOMES = { done: 'Finished', failed: 'This request failed', stopped: 'Stopped' } as const;

interface Props {
  request?: RequestView;
  tasks: TaskView[];
  /** How many times a check found something that was then fixed. */
  caught: number;
  live: boolean;
  /** Who waits for you, when somebody does. */
  waitsFor?: string;
  /** What the team made. */
  picture?: string;
}

/** The dark screen on the wall: what is being worked on and how far it is. */
export function WallScreen({ request, tasks, caught, live, waitsFor, picture }: Props) {
  const who = useWho();
  const claude = useAgents().find((a) => a.profile.id === EXECUTOR_AGENT);
  const now = useNow(live && Boolean(request) && !request?.outcome);

  if (!request && claude && !claude.canWork && !claude.health.checking) {
    return (
      <div className={styles.waiting}>
        <h1 className={styles.title}>Claude needs you first</h1>
        <p className={styles.progress}>Only Claude can make files. Press Fix it under Claude</p>
      </div>
    );
  }

  if (!request) {
    return (
      <div className={styles.screen}>
        <h1 className={styles.title}>Ready when you are</h1>
        <p className={styles.progress}>Pick an idea or write your own in the chat</p>
      </div>
    );
  }

  const done = tasks.filter((t) => t.status === 'done').length;
  const steps = tasks.length > 1 ? `${done} of ${tasks.length} steps` : tasks.length ? 'Working' : 'Choosing who does what';
  const broken = request.outcome === 'done' && lastChecks(tasks).some((c) => !c.passed);
  const took = formatDuration((request.finishedAt ? Date.parse(request.finishedAt) : now) - Date.parse(request.startedAt));

  return (
    <div className={request.outcome === 'done' && !broken ? styles.finished : waitsFor ? styles.waiting : styles.screen}>
      <h1 className={styles.title} dir="auto" title={request.title}>
        {request.title}
      </h1>
      {tasks.length > 1 && (
        <div className={styles.track} aria-hidden="true">
          <div className={styles.fill} style={{ width: `${(100 * done) / tasks.length}%` }} />
        </div>
      )}
      <p className={styles.progress}>
        <span aria-live="polite">{request.outcome ? (broken ? 'Finished, but something failed' : OUTCOMES[request.outcome]) : waitsFor ? `${waitsFor} needs you` : (catchIn(tasks, who) ?? steps)}</span>
        {(live || request.outcome) && ` · ${took}`}
        {request.outcome === 'done' && caught > 0 && ` · ${caught === 1 ? '1 problem' : `${caught} problems`} caught and fixed`}
      </p>
      {picture && <img className={styles.picture} src={picture} alt="" />}
    </div>
  );
}

/** Says so while a check has sent work back. */
function catchIn(tasks: TaskView[], who: (id: string) => Who): string | undefined {
  const fixing = tasks.find((t) => t.status === 'needs-fixes');
  const review = tasks.find((t) => t.reviews === fixing?.id);
  if (!fixing?.agents[0] || !review?.agents[0]) return undefined;
  return `${who(review.agents[0]).name} found something. ${who(fixing.agents[0]).name} is fixing it`;
}
