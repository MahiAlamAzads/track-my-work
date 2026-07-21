CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "color" VARCHAR(16) NOT NULL,
    "description" TEXT,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WorkSession" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "projectNameSnapshot" VARCHAR(120) NOT NULL,
    "projectColorSnapshot" VARCHAR(16) NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "notes" TEXT,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WorkSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SyncEvent" (
    "seq" BIGSERIAL NOT NULL,
    "entityType" VARCHAR(32) NOT NULL,
    "entityId" TEXT NOT NULL,
    "operation" VARCHAR(16) NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SyncEvent_pkey" PRIMARY KEY ("seq")
);

CREATE TABLE "SyncMutation" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SyncMutation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Project_updatedAt_idx" ON "Project"("updatedAt");
CREATE INDEX "Project_deletedAt_idx" ON "Project"("deletedAt");
CREATE INDEX "WorkSession_startedAt_idx" ON "WorkSession"("startedAt");
CREATE INDEX "WorkSession_projectId_idx" ON "WorkSession"("projectId");
CREATE INDEX "WorkSession_updatedAt_idx" ON "WorkSession"("updatedAt");
CREATE INDEX "WorkSession_deletedAt_idx" ON "WorkSession"("deletedAt");
CREATE INDEX "SyncEvent_seq_idx" ON "SyncEvent"("seq");
CREATE INDEX "SyncMutation_appliedAt_idx" ON "SyncMutation"("appliedAt");
