import { getPrisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/auth/http";
import { sha256 } from "@/lib/auth/crypto";

const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

function throttleKey(action: string, request: Request, identity: string): string {
  return sha256(`${action}|${getClientIp(request)}|${identity.toLowerCase()}`);
}

export async function getThrottleStatus(
  action: string,
  request: Request,
  identity: string,
): Promise<{ blocked: boolean; retryAfterSeconds: number }> {
  const record = await getPrisma().authThrottle.findUnique({
    where: { key: throttleKey(action, request, identity) },
  });
  if (!record?.blockedUntil || record.blockedUntil.getTime() <= Date.now()) {
    return { blocked: false, retryAfterSeconds: 0 };
  }
  return {
    blocked: true,
    retryAfterSeconds: Math.max(1, Math.ceil((record.blockedUntil.getTime() - Date.now()) / 1000)),
  };
}

export async function recordThrottleFailure(
  action: string,
  request: Request,
  identity: string,
): Promise<void> {
  const prisma = getPrisma();
  const key = throttleKey(action, request, identity);
  const now = new Date();
  const existing = await prisma.authThrottle.findUnique({ where: { key } });

  if (!existing || now.getTime() - existing.windowStartedAt.getTime() > WINDOW_MS) {
    await prisma.authThrottle.upsert({
      where: { key },
      create: { key, attempts: 1, windowStartedAt: now },
      update: { attempts: 1, windowStartedAt: now, blockedUntil: null },
    });
    return;
  }

  const attempts = existing.attempts + 1;
  await prisma.authThrottle.update({
    where: { key },
    data: {
      attempts,
      blockedUntil: attempts >= MAX_ATTEMPTS ? new Date(now.getTime() + BLOCK_MS) : existing.blockedUntil,
    },
  });
}

export async function clearThrottle(
  action: string,
  request: Request,
  identity: string,
): Promise<void> {
  await getPrisma().authThrottle.deleteMany({
    where: { key: throttleKey(action, request, identity) },
  });
}
