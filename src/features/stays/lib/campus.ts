import { useSyncExternalStore } from 'react';

/** The college distances are measured from. */
export interface Campus {
  id: string;
  name: string;
}

let picked: Campus | null = null;
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export function setCampus(campus: Campus | null) {
  picked = campus;
  for (const fn of listeners) fn();
}

/** The college picked since the app opened, shared by the search and every property page. */
export const useCampus = () => useSyncExternalStore(subscribe, () => picked, () => picked);
