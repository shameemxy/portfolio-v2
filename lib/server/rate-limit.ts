const HOUR = 60 * 60 * 1000;
const hits = new Map<string, number[]>();

/**
 * Per-instance guard that works even without a database.
 * The stored hourly limit in the message table is the one shared by every instance.
 */
export function underLimit(key: string, limit: number): boolean {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [name, times] of hits) if (times[times.length - 1] < now - HOUR) hits.delete(name);
  }
  const recent = (hits.get(key) ?? []).filter((time) => time > now - HOUR);
  if (recent.length >= limit) return false;
  recent.push(now);
  hits.set(key, recent);
  return true;
}
