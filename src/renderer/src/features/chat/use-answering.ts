import { useState } from 'react';
import type { Question } from '@shared/events';

/** Which open question the next typed message answers, if any. */
export function useAnswering(questions: Question[]) {
  const [picked, setPicked] = useState('');
  const [skipped, setSkipped] = useState<string[]>([]);
  const open = questions.filter((q) => !skipped.includes(q.id));
  const target = open.find((q) => q.id === picked) ?? open[0];
  const skip = (id: string) => setSkipped((now) => [...now, id]);

  return {
    target,
    choose: (id: string) => {
      setPicked(id);
      setSkipped((now) => now.filter((other) => other !== id));
    },
    skip,
    /** You were already writing something else, so the question waits until you choose it. */
    keepWriting: () => target && target.id !== picked && skip(target.id),
  };
}
