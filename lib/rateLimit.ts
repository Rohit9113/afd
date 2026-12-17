/**
 * FILE PATH: lib/rateLimit.ts
 *
 * Simple limiter to slow down password guessing.
 * It keeps counts in memory, which is fine for one server. It resets when the server
 * restarts, and it is not shared between several servers. For a bigger setup, move the
 * counters to Redis or MongoDB later.
 */

type Entry = { count: number; resetAt: number };

const g = globalThis as typeof globalThis & { __rateLimits?: Map<string, Map<string, Entry>> };
const stores = (g.__rateLimits ??= new Map());

export function createLimiter(name: string, max: number, windowMs: number) {
  const store = stores.get(name) ?? new Map<string, Entry>();
  stores.set(name, store);

  const live = (key: string): Entry | undefined => {
    const entry = store.get(key);
    if (entry && entry.resetAt <= Date.now()) {
      store.delete(key);
      return undefined;
    }
    return entry;
  };

  return {
    /** Is this key already over the limit? */
    check(key: string): { blocked: boolean; retryAfterSeconds: number } {
      const entry = live(key);
      if (!entry || entry.count < max) return { blocked: false, retryAfterSeconds: 0 };
      return { blocked: true, retryAfterSeconds: Math.ceil((entry.resetAt - Date.now()) / 1000) };
    },
    /** Count one failed attempt. */
    hit(key: string) {
      if (store.size > 5000) store.clear(); // never let the map grow without limit
      const entry = live(key);
      if (entry) entry.count += 1;
      else store.set(key, { count: 1, resetAt: Date.now() + windowMs });
    },
    /** Forget this key (after a successful login). */
    reset(key: string) {
      store.delete(key);
    },
  };
}