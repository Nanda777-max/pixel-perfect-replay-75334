import { useEffect, useRef } from 'react';

/** Moves keyboard focus into a window when it opens, keeps Tab inside it, and puts focus back afterwards. */
export function useDialog<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const before = document.activeElement as HTMLElement | null;
    el.focus({ preventScroll: true });
    const tab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const stops = [...el.querySelectorAll<HTMLElement>('button, a[href], summary, input')].filter(x => x.offsetParent !== null && !x.closest('[inert]'));
      const first = stops[0], last = stops[stops.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    el.addEventListener('keydown', tab);
    return () => { el.removeEventListener('keydown', tab); before?.focus?.({ preventScroll: true }); };
  }, []);
  return ref;
}
