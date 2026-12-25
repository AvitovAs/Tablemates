import { useEffect, useState } from 'react';

const STEP_MS = 700;

/** Moves from step 1 to the last step, and lets you pause or jump. */
export function useReplay(length: number) {
  const [step, setStep] = useState(1);
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const atEnd = step >= length;

  useEffect(() => {
    if (!playing || atEnd) return;
    const timer = setTimeout(() => setStep((now) => now + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, step, atEnd]);

  return {
    step,
    playing: playing && !atEnd,
    jump: (next: number) => {
      setStep(Math.min(Math.max(next, 1), length));
      setPlaying(false);
    },
    toggle: () => {
      if (atEnd) setStep(1);
      setPlaying(atEnd || !playing);
    },
  };
}
