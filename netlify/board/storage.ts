// The few storage operations the noticeboard needs, on top of Netlify Blobs.
import type { getStore } from '@netlify/blobs';

export interface Storage {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  /** Saves only if nothing is stored under this key yet. Returns whether it saved. */
  setNew(key: string, value: unknown): Promise<boolean>;
  delete(key: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
}

export function netlifyStorage(store: ReturnType<typeof getStore>): Storage {
  return {
    get: async key => store.get(key, { type: 'json' }),
    set: async (key, value) => { await store.setJSON(key, value); },
    setNew: async (key, value) => (await store.setJSON(key, value, { onlyIfNew: true })).modified,
    delete: key => store.delete(key),
    list: async prefix => (await store.list(prefix ? { prefix } : {})).blobs.map(blob => blob.key),
  };
}
