export type PwaOfflineStatus =
  | "unsupported"
  | "development"
  | "preparing"
  | "ready"
  | "error";

export interface PwaStatusSnapshot {
  status: PwaOfflineStatus;
  message: string;
}

const listeners = new Set<() => void>();

const initialSnapshot: PwaStatusSnapshot = {
  status: "preparing",
  message: "Preparing offline access…",
};

let snapshot = initialSnapshot;

export function setPwaStatus(next: PwaStatusSnapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

export function getPwaStatus() {
  return snapshot;
}

export function getServerPwaStatus(): PwaStatusSnapshot {
  return initialSnapshot;
}

export function subscribePwaStatus(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
