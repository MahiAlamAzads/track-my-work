import {
  applyRemoteEvents,
  getClientDatabaseOwner,
  getMeta,
  getOutbox,
  removeOutboxMutations,
  setMeta,
} from "@/lib/client-db";
import type { SyncEventPayload } from "@/types/domain";

interface SyncResponse {
  acceptedMutationIds: string[];
  events: SyncEventPayload[];
  nextCursor: string;
  hasMore: boolean;
}

let activeSync: Promise<void> | null = null;

function getDeviceId(ownerId: string): string {
  const key = `focuslog-device-id:${ownerId}`;
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const created = crypto.randomUUID();
  localStorage.setItem(key, created);
  return created;
}

export async function syncNow(): Promise<void> {
  if (activeSync) return activeSync;
  activeSync = performSync().finally(() => {
    activeSync = null;
  });
  return activeSync;
}

async function performSync(): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("You are offline. Changes are safely stored on this device.");
  }

  const ownerId = getClientDatabaseOwner();
  if (!ownerId) throw new Error("Sign in before syncing.");

  let cursor = (await getMeta("sync-cursor")) ?? "0";
  let firstRequest = true;

  for (let page = 0; page < 10; page += 1) {
    const mutations = firstRequest ? await getOutbox(100) : [];
    const response = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: getDeviceId(ownerId),
        cursor,
        mutations,
      }),
      credentials: "same-origin",
      cache: "no-store",
    });

    const result = (await response.json().catch(() => null)) as
      | (SyncResponse & { error?: string })
      | null;

    if (!response.ok) {
      throw new Error(result?.error ?? (response.status === 401 ? "Sign in again to sync." : "Cloud sync failed."));
    }

    await applyRemoteEvents(result?.events ?? []);
    await removeOutboxMutations(result?.acceptedMutationIds ?? []);

    cursor = result?.nextCursor ?? cursor;
    await setMeta("sync-cursor", cursor);
    firstRequest = false;

    if (!result?.hasMore) return;
  }

  throw new Error("Sync stopped after too many pages. Run it again to continue.");
}
