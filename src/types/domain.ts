export type SyncStatus = "pending" | "synced";

export interface ProjectRecord {
  id: string;
  name: string;
  color: string;
  description: string | null;
  clientUpdatedAt: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface WorkSessionRecord {
  id: string;
  projectId: string;
  projectNameSnapshot: string;
  projectColorSnapshot: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  notes: string | null;
  clientUpdatedAt: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export type SyncEntityType = "project" | "session";
export type SyncOperation = "upsert" | "delete";

export interface OutboxMutation {
  id: string;
  entityType: SyncEntityType;
  entityId: string;
  operation: SyncOperation;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface SyncEventPayload {
  seq: string;
  entityType: SyncEntityType;
  entityId: string;
  operation: SyncOperation;
  payload: Record<string, unknown>;
}
