import { useAgents } from '../../app/agents-context';
import { Character } from '../room/Character';
import styles from './StartCard.module.css';

interface Props {
  /** False until there is a folder to work in. */
  ready: boolean;
  ideas: string[];
  /** "Surprise me" picks one of these. */
  surprises: string[];
  onPick: (idea: string) => void;
}

/** Fills the empty chat: who is here, and a few things to ask for. */
export function StartCard({ ready, ideas, surprises, onPick }: Props) {
  const agents = useAgents();
  return (
    <div className={styles.start}>
      <div className={styles.faces}>
        {agents.slice(0, 5).map((a) => (
          <Character key={a.profile.id} profile={a.profile} mood="idle" headOnly />
        ))}
      </div>
      <h3>{ready ? 'What should we make?' : 'Hello! We build small apps together.'}</h3>
      {!ready && <p>First choose where we put our work, on the screen on the wall.</p>}
      {ready && ideas.map((idea) => (
        <button key={idea} type="button" className={styles.idea} onClick={() => onPick(idea)}>
          {idea}
        </button>
      ))}
      {ready && (
      <button type="button" className={styles.idea} onClick={() => onPick(surprises[Math.floor(Math.random() * surprises.length)] ?? '')}>
        Surprise me
      </button>
      )}
    </div>
  );
}
