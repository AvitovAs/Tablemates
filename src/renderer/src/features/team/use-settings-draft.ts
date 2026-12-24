import { useState } from 'react';
import type { Settings, SettingsPatch } from '@shared/settings';
import { useRun } from '../../ui/Toasts';

export type Editable = Required<SettingsPatch>;

/** Holds your edits until you press Save. */
export function useSettingsDraft(settings: Settings) {
  const run = useRun();
  const [changes, setChanges] = useState<Editable | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const values: Editable = changes ?? { brief: settings.brief, roles: settings.roles, limits: settings.limits };

  return {
    values,
    dirty: changes !== null,
    saving,
    saved,
    valid: Object.values(values.limits).every((n) => Number.isFinite(n) && n >= 0),
    edit: (patch: SettingsPatch) => {
      setChanges((now) => ({ ...(now ?? values), ...patch }));
      setSaved(false);
    },
    discard: () => setChanges(null),
    save: async () => {
      setSaving(true);
      const sent = changes;
      const ok = await run(() => window.harness.saveSettings(values));
      setSaving(false);
      if (!ok) return;
      // Keep anything typed while the save was on its way.
      setChanges((now) => (now === sent ? null : now));
      setSaved(true);
    },
  };
}

export type SettingsDraft = ReturnType<typeof useSettingsDraft>;
