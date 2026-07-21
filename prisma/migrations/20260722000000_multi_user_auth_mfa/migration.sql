-- FocusLog v1.3 converts the single-user sync database to per-user ownership.
-- Existing timer data is intentionally removed. The user requested a clean start.
TRUNCATE TABLE "SyncEvent", "SyncMutation", "WorkSession", "Project" RESTART IDENTITY CASCADE;

DROP INDEX IF EXISTS "Project_updatedAt_idx";
DROP INDEX IF EXISTS "Project_deletedAt_idx";
DROP INDEX IF EXISTS "WorkSession_startedAt_idx";
DROP INDEX IF EXISTS "WorkSession_projectId_idx";
DROP INDEX IF EXISTS "WorkSession_updatedAt_idx";
DROP INDEX IF EXISTS "WorkSession_deletedAt_idx";
DROP INDEX IF EXISTS "SyncEvent_seq_idx";
DROP INDEX IF EXISTS "SyncMutation_appliedAt_idx";

CREATE TABLE "User" (
  "id" TEXT NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "email" VARCHAR(320) NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
  "mfaSecretEncrypted" TEXT,
  "mfaPendingSecretEncrypted" TEXT,
  "mfaPendingCreatedAt" TIMESTAMP(3),
  "mfaLastUsedCounter" BIGINT,
  "passwordChangedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastLoginAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuthSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" VARCHAR(64) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "userAgent" VARCHAR(500),
  "ipHash" VARCHAR(64),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MfaLoginChallenge" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" VARCHAR(64) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MfaLoginChallenge_pkey" PRIMARY KEY ("id")
);


CREATE TABLE "MfaRecoveryCode" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "codeHash" VARCHAR(64) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MfaRecoveryCode_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuthThrottle" (
  "key" VARCHAR(64) NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "windowStartedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "blockedUntil" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AuthThrottle_pkey" PRIMARY KEY ("key")
);

ALTER TABLE "Project" ADD COLUMN "userId" TEXT NOT NULL;
ALTER TABLE "WorkSession" ADD COLUMN "userId" TEXT NOT NULL;
ALTER TABLE "SyncEvent" ADD COLUMN "userId" TEXT NOT NULL;
ALTER TABLE "SyncMutation" ADD COLUMN "userId" TEXT NOT NULL;

ALTER TABLE "Project" DROP CONSTRAINT "Project_pkey";
ALTER TABLE "Project" ADD CONSTRAINT "Project_pkey" PRIMARY KEY ("userId", "id");
ALTER TABLE "WorkSession" DROP CONSTRAINT "WorkSession_pkey";
ALTER TABLE "WorkSession" ADD CONSTRAINT "WorkSession_pkey" PRIMARY KEY ("userId", "id");
ALTER TABLE "SyncMutation" DROP CONSTRAINT "SyncMutation_pkey";
ALTER TABLE "SyncMutation" ADD CONSTRAINT "SyncMutation_pkey" PRIMARY KEY ("userId", "id");

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");
CREATE UNIQUE INDEX "AuthSession_tokenHash_key" ON "AuthSession"("tokenHash");
CREATE INDEX "AuthSession_userId_idx" ON "AuthSession"("userId");
CREATE INDEX "AuthSession_expiresAt_idx" ON "AuthSession"("expiresAt");
CREATE UNIQUE INDEX "MfaLoginChallenge_tokenHash_key" ON "MfaLoginChallenge"("tokenHash");
CREATE INDEX "MfaLoginChallenge_userId_idx" ON "MfaLoginChallenge"("userId");
CREATE INDEX "MfaLoginChallenge_expiresAt_idx" ON "MfaLoginChallenge"("expiresAt");
CREATE UNIQUE INDEX "MfaRecoveryCode_codeHash_key" ON "MfaRecoveryCode"("codeHash");
CREATE INDEX "MfaRecoveryCode_userId_idx" ON "MfaRecoveryCode"("userId");
CREATE INDEX "AuthThrottle_blockedUntil_idx" ON "AuthThrottle"("blockedUntil");
CREATE INDEX "Project_userId_updatedAt_idx" ON "Project"("userId", "updatedAt");
CREATE INDEX "Project_userId_deletedAt_idx" ON "Project"("userId", "deletedAt");
CREATE INDEX "WorkSession_userId_startedAt_idx" ON "WorkSession"("userId", "startedAt");
CREATE INDEX "WorkSession_userId_projectId_idx" ON "WorkSession"("userId", "projectId");
CREATE INDEX "WorkSession_userId_updatedAt_idx" ON "WorkSession"("userId", "updatedAt");
CREATE INDEX "WorkSession_userId_deletedAt_idx" ON "WorkSession"("userId", "deletedAt");
CREATE INDEX "SyncEvent_userId_seq_idx" ON "SyncEvent"("userId", "seq");
CREATE INDEX "SyncMutation_userId_appliedAt_idx" ON "SyncMutation"("userId", "appliedAt");

ALTER TABLE "AuthSession" ADD CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MfaLoginChallenge" ADD CONSTRAINT "MfaLoginChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MfaRecoveryCode" ADD CONSTRAINT "MfaRecoveryCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Project" ADD CONSTRAINT "Project_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkSession" ADD CONSTRAINT "WorkSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SyncEvent" ADD CONSTRAINT "SyncEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SyncMutation" ADD CONSTRAINT "SyncMutation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
