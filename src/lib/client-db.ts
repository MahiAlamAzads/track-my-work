import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  OutboxMutation,
  ProjectRecord,
  SyncEventPayload,
  WorkSessionRecord,
} from "@/types/domain";

interface MetaRecord {
  key: string;
  value: string;
}

interface FocusLogDB extends DBSchema {
  projects: {
    key: string;
    value: ProjectRecord;
    indexes: { "by-updated-at": string };
  };
  sessions: {
    key: string;
    value: WorkSessionRecord;
    indexes: {
      "by-started-at": string;
      "by-project-id": string;
    };
  };
  outbox: {
    key: string;
    value: OutboxMutation;
    indexes: { "by-created-at": string };
  };
  meta: {
    key: string;
    value: MetaRecord;
  };
}

let databaseOwnerId: string | null = null;
let databasePromise: Promise<IDBPDatabase<FocusLogDB>> | null = null;

export function configureClientDatabase(ownerId: string | null): void {
  if (databaseOwnerId === ownerId) return;
  if (databasePromise) {
    void databasePromise.then((database) => database.close()).catch(() => undefined);
  }
  databaseOwnerId = ownerId;
  databasePromise = null;
}

export function getClientDatabaseOwner(): string | null {
  return databaseOwnerId;
}

function getDatabase() {
  if (typeof window === "undefined") {
    throw new Error("IndexedDB is only available in the browser.");
  }
  if (!databaseOwnerId) {
    throw new Error("Sign in before accessing local FocusLog data.");
  }

  databasePromise ??= openDB<FocusLogDB>(`focuslog-db-${databaseOwnerId}`, 1, {
    upgrade(database) {
      const projects = database.createObjectStore("projects", { keyPath: "id" });
      projects.createIndex("by-updated-at", "updatedAt");

      const sessions = database.createObjectStore("sessions", { keyPath: "id" });
      sessions.createIndex("by-started-at", "startedAt");
      sessions.createIndex("by-project-id", "projectId");

      const outbox = database.createObjectStore("outbox", { keyPath: "id" });
      outbox.createIndex("by-created-at", "createdAt");

      database.createObjectStore("meta", { keyPath: "key" });
    },
  });

  return databasePromise;
}

export async function getAllProjects(): Promise<ProjectRecord[]> {
  return (await getDatabase()).getAll("projects");
}

export async function getAllSessions(): Promise<WorkSessionRecord[]> {
  return (await getDatabase()).getAllFromIndex("sessions", "by-started-at");
}

export async function saveProject(record: ProjectRecord, enqueue = true): Promise<void> {
  const database = await getDatabase();
  const transaction = database.transaction(["projects", "outbox"], "readwrite");
  await transaction.objectStore("projects").put(record);

  if (enqueue) {
    await transaction.objectStore("outbox").put({
      id: crypto.randomUUID(),
      entityType: "project",
      entityId: record.id,
      operation: record.deletedAt ? "delete" : "upsert",
      payload: stripClientFields(record),
      createdAt: new Date().toISOString(),
    });
  }

  await transaction.done;
}

export async function saveSession(record: WorkSessionRecord, enqueue = true): Promise<void> {
  const database = await getDatabase();
  const transaction = database.transaction(["sessions", "outbox"], "readwrite");
  await transaction.objectStore("sessions").put(record);

  if (enqueue) {
    await transaction.objectStore("outbox").put({
      id: crypto.randomUUID(),
      entityType: "session",
      entityId: record.id,
      operation: record.deletedAt ? "delete" : "upsert",
      payload: stripClientFields(record),
      createdAt: new Date().toISOString(),
    });
  }

  await transaction.done;
}

function stripClientFields<T extends { syncStatus: string }>(record: T) {
  const payload: Record<string, unknown> = { ...record };
  delete payload.syncStatus;
  return payload;
}

export async function getOutbox(limit = 100): Promise<OutboxMutation[]> {
  const database = await getDatabase();
  const values = await database.getAllFromIndex("outbox", "by-created-at");
  return values.slice(0, limit);
}

export async function removeOutboxMutations(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const database = await getDatabase();
  const transaction = database.transaction("outbox", "readwrite");
  await Promise.all(ids.map((id) => transaction.store.delete(id)));
  await transaction.done;
}

export async function getMeta(key: string): Promise<string | null> {
  const record = await (await getDatabase()).get("meta", key);
  return record?.value ?? null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await (await getDatabase()).put("meta", { key, value });
}

export async function applyRemoteEvents(events: SyncEventPayload[]): Promise<void> {
  if (events.length === 0) return;
  const database = await getDatabase();
  const transaction = database.transaction(["projects", "sessions"], "readwrite");

  for (const event of events) {
    if (event.entityType === "project") {
      await transaction.objectStore("projects").put(normalizeRemoteProject(event.payload));
    } else {
      await transaction.objectStore("sessions").put(normalizeRemoteSession(event.payload));
    }
  }

  await transaction.done;
}

function normalizeRemoteProject(payload: Record<string, unknown>): ProjectRecord {
  return {
    id: String(payload.id),
    name: String(payload.name),
    color: String(payload.color),
    description: payload.description ? String(payload.description) : null,
    clientUpdatedAt: String(payload.clientUpdatedAt),
    deletedAt: payload.deletedAt ? String(payload.deletedAt) : null,
    createdAt: String(payload.createdAt),
    updatedAt: String(payload.updatedAt),
    syncStatus: "synced",
  };
}

function normalizeRemoteSession(payload: Record<string, unknown>): WorkSessionRecord {
  return {
    id: String(payload.id),
    projectId: String(payload.projectId),
    projectNameSnapshot: String(payload.projectNameSnapshot),
    projectColorSnapshot: String(payload.projectColorSnapshot),
    startedAt: String(payload.startedAt),
    endedAt: String(payload.endedAt),
    durationSeconds: Number(payload.durationSeconds),
    notes: payload.notes ? String(payload.notes) : null,
    clientUpdatedAt: String(payload.clientUpdatedAt),
    deletedAt: payload.deletedAt ? String(payload.deletedAt) : null,
    createdAt: String(payload.createdAt),
    updatedAt: String(payload.updatedAt),
    syncStatus: "synced",
  };
}

export async function exportLocalData() {
  const [projects, sessions] = await Promise.all([getAllProjects(), getAllSessions()]);
  return {
    version: 2,
    ownerId: databaseOwnerId,
    exportedAt: new Date().toISOString(),
    projects,
    sessions,
  };
}
