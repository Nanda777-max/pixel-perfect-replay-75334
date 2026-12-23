// Talks to the noticeboard service (netlify/). Its address is `boardApi` in src/content/site.ts;
// VITE_BOARD_API can override it for testing. While there's no address, the board stays closed.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { site } from '@/content/site';
import type { Kind, Note, Review } from './board';

const address = () => ((import.meta.env['VITE_BOARD_API'] as string | undefined) ?? site.boardApi).trim().replace(/\/+$/, '');
export const boardIsOpen = () => address() !== '';

interface List<T> { status: 'idle' | 'loading' | 'ready' | 'failed'; items: T[]; loadedAt: number }
interface Lists { notes: List<Note>; reviews: List<Review> }
const empty = (): Lists => ({ notes: { status: 'idle', items: [], loadedAt: 0 }, reviews: { status: 'idle', items: [], loadedAt: 0 } });
let lists = empty();
const initial = empty();
const listeners = new Set<() => void>();
const update = <K extends keyof Lists>(kind: K, change: Partial<Lists[K]>) => { lists = { ...lists, [kind]: { ...lists[kind], ...change } }; listeners.forEach(listener => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
/** For tests: start again with nothing loaded. */
export const forgetBoard = () => { lists = empty(); };

/** Long enough for a sleepy connection, short enough that nobody waits for ever. */
const request = (kind: Kind, init?: RequestInit) => fetch(`${address()}/api/${kind}`, { ...init, signal: AbortSignal.timeout?.(20_000) ?? null });

async function load(kind: keyof Lists) {
  if (!boardIsOpen() || lists[kind].status === 'loading') return;
  update(kind, { status: 'loading' });
  try {
    const response = await request(kind);
    if (!response.ok) throw new Error(String(response.status));
    update(kind, { status: 'ready', items: (await response.json()).items, loadedAt: Date.now() });
  } catch { update(kind, { status: 'failed' }); }
}

/** The posted notes or reviews, fetched when first needed and again after half a minute. */
export function useBoard<K extends keyof Lists>(kind: K): Lists[K] & { reload: () => void } {
  const list = useSyncExternalStore(subscribe, () => lists[kind], () => initial[kind]);
  const reload = useCallback(() => { void load(kind); }, [kind]);
  useEffect(() => { if (Date.now() - lists[kind].loadedAt > 30_000) void load(kind); }, [kind]);
  return { ...list, reload };
}

export interface Sent { ok: boolean; message: string; id?: string }
/** Sends a form. The reply is always something that can be shown to the visitor. */
export async function sendToBoard(kind: Kind, values: Record<string, unknown>): Promise<Sent> {
  try {
    const response = await request(kind, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(values) });
    const reply = await response.json() as { message?: string; item?: Note & Review };
    const { item } = reply;
    if (response.ok && item && kind !== 'enquiries') update(kind, { status: 'ready', items: [item, ...lists[kind].items.filter(other => other.id !== item.id)] as Note[] & Review[] });
    return { ok: response.ok, message: reply.message ?? 'Something went wrong. Please try again.', ...(item ? { id: item.id } : {}) };
  } catch {
    return { ok: false, message: 'That couldn’t be sent. Please check your connection and try again; your words are still here.' };
  }
}
