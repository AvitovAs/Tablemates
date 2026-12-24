export const SCREENS = [
  { id: 'room', name: 'Room' },
  { id: 'tasks', name: 'Tasks' },
  { id: 'team', name: 'Team' },
  { id: 'approvals', name: 'Approvals' },
  { id: 'history', name: 'History' },
] as const;

export type ScreenId = (typeof SCREENS)[number]['id'];
