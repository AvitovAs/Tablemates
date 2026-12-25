import { useEffect, useRef, useState } from 'react';
import type { RoomState } from '@shared/room-state';

interface Waiting {
  text: string;
  /** After a Stop, a failure or a restart the message goes only when you press Send. */
  byHand?: boolean;
}

const SAVED = 'next-messages';

function saved(): Record<string, Waiting> {
  const all = Object.entries(JSON.parse(localStorage.getItem(SAVED) ?? '{}') as Record<string, Waiting>);
  return Object.fromEntries(all.filter(([, w]) => w.text).map(([folder, w]) => [folder, { ...w, byHand: true }]));
}

/** One message for each project that waits until the team is done. It is kept when the app closes. */
export function useNextMessage(projectDir: string, room: RoomState, running: boolean, send: (text: string) => Promise<boolean>) {
  const [all, setAll] = useState(saved);
  useEffect(() => localStorage.setItem(SAVED, JSON.stringify(all)), [all]);
  const { text, byHand } = all[projectDir] ?? { text: '' };
  const change = (next: (now: Waiting) => Waiting) => setAll((now) => ({ ...now, [projectDir]: next(now[projectDir] ?? { text: '' }) }));
  const wasRunning = useRef(running);
  const outcome = room.requests.at(-1)?.outcome;

  const sendNow = async () => {
    change(() => ({ text: '' }));
    if (!(await send(text))) change((now) => (now.text ? now : { text, byHand: true }));
  };

  useEffect(() => {
    const ended = wasRunning.current && !running;
    wasRunning.current = running;
    if (!ended || !text) return;
    if (outcome !== 'done') change((now) => ({ ...now, byHand: true }));
    else if (!byHand) void sendNow();
  });

  return {
    text,
    /** A second message joins the first. */
    hold: (more: string) => change((now) => ({ ...now, text: now.text ? `${now.text}\n\n${more}` : more })),
    drop: () => change(() => ({ text: '' })),
    sendNow,
  };
}
