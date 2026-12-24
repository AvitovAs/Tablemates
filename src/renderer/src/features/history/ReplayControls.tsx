import { Button } from '../../ui/Button';
import type { useReplay } from './use-replay';
import styles from './ReplayControls.module.css';

export function ReplayControls({ replay, length }: { replay: ReturnType<typeof useReplay>; length: number }) {
  const { step, playing, jump, toggle } = replay;
  return (
    <div className={styles.controls}>
      <Button tone="primary" className={styles.play} onClick={toggle}>
        {playing ? 'Pause' : 'Play'}
      </Button>
      <Button disabled={step <= 1} onClick={() => jump(step - 1)}>
        Step back
      </Button>
      <Button disabled={step >= length} onClick={() => jump(step + 1)}>
        Step forward
      </Button>
      <input
        type="range"
        aria-label="Moment in the replay"
        aria-valuetext={`Step ${step} of ${length}`}
        min={1}
        max={length}
        value={step}
        onChange={(event) => jump(Number(event.target.value))}
      />
      <span>
        {step} of {length}
      </span>
    </div>
  );
}
