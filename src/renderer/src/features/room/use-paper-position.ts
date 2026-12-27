import { useEffect, useState, type RefObject } from 'react';
import type { AgentId } from '@shared/agents';

/** Where the paper should lie in front of one seat, measured inside the stage. */
export function usePaperPosition(
  stage: RefObject<HTMLElement | null>,
  paper: RefObject<HTMLElement | null>,
  agentId: AgentId,
): { left: number; top: number } | null {
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);

  // An ordinary effect: the stage is our parent, so its ref is not set yet during layout effects.
  useEffect(() => {
    const area = stage.current!;
    const measure = () => {
      const spot = area.querySelector(`[data-paper-spot="${CSS.escape(agentId)}"]`);
      if (!spot || !paper.current) return setPosition(null);
      const box = area.getBoundingClientRect();
      const at = spot.getBoundingClientRect();
      const half = paper.current.offsetWidth / 2;
      const middle = at.left - box.left + at.width / 2;
      setPosition({ left: Math.min(Math.max(middle, half), box.width - half), top: at.top - box.top + 26 });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [stage, paper, agentId]);

  return position;
}
