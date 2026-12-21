/**
 * Process-local cache for read-mostly data. Concurrent callers for the same key share one in-flight
 * load, so a burst of app launches costs one database round trip instead of one per request.
 */
type Entry = { expiresAt: number; value: Promise<unknown> };

export function createTtlCache(ttlMs: number, maxEntries = 500) {
  const entries = new Map<string, Entry>();

  return {
    get<T>(key: string, load: () => Promise<T>): Promise<T> {
      const now = Date.now();
      const hit = entries.get(key);
      if (hit && hit.expiresAt > now) return hit.value as Promise<T>;

      const value = load();
      entries.set(key, { expiresAt: now + ttlMs, value });
      value.catch(() => entries.delete(key));
      if (entries.size > maxEntries) {
        const oldest = entries.keys().next().value;
        if (oldest !== undefined) entries.delete(oldest);
      }
      return value;
    },
    clear() {
      entries.clear();
    },
  };
}
