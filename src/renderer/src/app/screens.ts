export const SCREENS = [
  { id: 'room', name: 'Room' },
  { id: 'work', name: 'Work' },
  { id: 'team', name: 'Team' },
  { id: 'settings', name: 'Settings' },
] as const;

export type ScreenId = (typeof SCREENS)[number]['id'];
