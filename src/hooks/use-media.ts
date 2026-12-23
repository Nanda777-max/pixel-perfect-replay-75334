import { useCallback, useSyncExternalStore } from 'react';

/** Whether a CSS media query matches right now. */
export function useMedia(query: string) {
  const subscribe = useCallback((notify: () => void) => { const m = window.matchMedia(query); m.addEventListener('change', notify); return () => m.removeEventListener('change', notify); }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
