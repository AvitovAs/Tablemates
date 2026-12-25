import { useCallback, useEffect, useRef, useState } from 'react';
import type { Settings, SettingsPatch } from '@shared/settings';
import { useRun } from '../ui/Toasts';

const WAIT_MS = 400;

export interface SettingsEditor {
  /** The settings with your latest edits in them. */
  values: Settings;
  /** Shows the edit at once and saves it a moment later, so typing does not save every letter. */
  edit(patch: SettingsPatch): void;
  /** Saves what is still waiting. Call it before something that uses the settings. */
  flush(): Promise<void>;
}

/** Every setting saves itself. There is no Save button anywhere. */
export function useSettingsEditor(settings: Settings): SettingsEditor {
  const run = useRun();
  const [edits, setEdits] = useState<SettingsPatch>({});
  const waiting = useRef<SettingsPatch>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const patch = waiting.current;
    if (!Object.keys(patch).length) return;
    waiting.current = {};
    if (!(await run(() => window.harness.saveSettings(patch)))) {
      // Kept, so that nothing typed is lost. The next edit tries again.
      waiting.current = { ...patch, ...waiting.current };
      return;
    }
    // By now the saved settings have arrived. An edit made meanwhile stays on top of them.
    setEdits(waiting.current);
  }, [run]);

  const edit = useCallback(
    (patch: SettingsPatch) => {
      waiting.current = { ...waiting.current, ...patch };
      setEdits((now) => ({ ...now, ...patch }));
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), WAIT_MS);
    },
    [flush],
  );

  useEffect(() => {
    const save = () => void flush();
    window.addEventListener('pagehide', save);
    return () => window.removeEventListener('pagehide', save);
  }, [flush]);

  return { values: { ...settings, ...edits }, edit, flush };
}
