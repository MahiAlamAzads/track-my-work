import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getClientIp, isSecureRequest } from "@/lib/auth/http";
import { randomToken, sha256 } from "@/lib/auth/crypto";
import { SESSION_COOKIE_NAME, SESSION_DURATION_MS } from "@/lib/auth/config";
import type { AuthUser } from "@/types/auth";

export interface AuthenticatedSession {
  sessionId: string;
  tokenHash: string;
  user: AuthUser;
}

function parseCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    if (key === name) return part.slice(separator + 1).trim();
  }
  return null;
}

function toAuthUser(user: { id: string; name: string; email: string; mfaEnabled: boolean }): AuthUser {
  return { id: user.id, name: user.name, email: user.email, mfaEnabled: user.mfaEnabled };
}

export async function createSession(userId: string, request: Request) {
  const prisma = getPrisma();
  const token = randomToken(32);
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  const ipHash = sha256(getClientIp(request));
  const userAgent = request.headers.get("user-agent")?.slice(0, 500) || null;

  await prisma.authSession.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  }).catch(() => undefined);

  const session = await prisma.authSession.create({
    data: {
      id: crypto.randomUUID(),
      userId,
      tokenHash,
      expiresAt,
      ipHash,
      userAgent,
    },
  });

  return { token, expiresAt, sessionId: session.id };
}

export function attachSessionCookie(
  response: NextResponse,
  request: Request,
  token: string,
  expiresAt: Date,
): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse, request: Request): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    expires: new Date(0),
  });
}

export async function getAuthenticatedSession(request: Request): Promise<AuthenticatedSession | null> {
  const token = parseCookie(request, SESSION_COOKIE_NAME);
  if (!token) return null;
  const tokenHash = sha256(token);
  const prisma = getPrisma();
  const session = await prisma.authSession.findUnique({
    where: { tokenHash },
    include: {
      user: { select: { id: true, name: true, email: true, mfaEnabled: true } },
    },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.authSession.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  if (Date.now() - session.lastSeenAt.getTime() > 24 * 60 * 60 * 1000) {
    await prisma.authSession.update({
      where: { id: session.id },
      data: { lastSeenAt: new Date() },
    }).catch(() => undefined);
  }

  return { sessionId: session.id, tokenHash, user: toAuthUser(session.user) };
}

export async function revokeCurrentSession(request: Request): Promise<void> {
  const token = parseCookie(request, SESSION_COOKIE_NAME);
  if (!token) return;
  await getPrisma().authSession.deleteMany({ where: { tokenHash: sha256(token) } });
}
