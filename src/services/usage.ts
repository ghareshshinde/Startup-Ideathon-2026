/** Counts real calls to each Google service in this session, for the Under the hood page. */
export type ServiceKey =
  | 'gemini'
  | 'adk'
  | 'search'
  | 'live'
  | 'gmail'
  | 'calendar'
  | 'sheets'
  | 'firebase'
  | 'rules';

export interface UsageEntry {
  calls: number;
  last: number | null;
}

const usage = new Map<ServiceKey, UsageEntry>();
const listeners = new Set<() => void>();

export function recordUsage(key: ServiceKey, count = 1): void {
  const prev = usage.get(key) ?? { calls: 0, last: null };
  usage.set(key, { calls: prev.calls + count, last: Date.now() });
  listeners.forEach((fn) => fn());
}

export function getUsage(key: ServiceKey): UsageEntry {
  return usage.get(key) ?? { calls: 0, last: null };
}

export function subscribeUsage(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
