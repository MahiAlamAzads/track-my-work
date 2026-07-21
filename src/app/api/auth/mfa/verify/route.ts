import { NextResponse } from "next/server";
import { z } from "zod";
import { sha256 } from "@/lib/auth/crypto";
import { rejectCrossSiteRequest } from "@/lib/auth/http";
import { verifyAndConsumeSecondFactor } from "@/lib/auth/mfa";
import { clearThrottle, getThrottleStatus, recordThrottleFailure } from "@/lib/auth/rate-limit";
import { attachSessionCookie, createSession } from "@/lib/auth/session";
import { getPrisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  challengeToken: z.string().min(20).max(200),
  code: z.string().trim().min(6).max(32),
});

export async function POST(request: Request) {
  const crossSite = rejectCrossSiteRequest(request);
  if (crossSite) return crossSite;

  let input: z.infer<typeof schema>;
  try {
    input = schema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Enter your authenticator or recovery code." }, { status: 400 });
  }

  const identity = sha256(input.challengeToken);
  const throttle = await getThrottleStatus("mfa", request, identity);
  if (throttle.blocked) {
    return NextResponse.json(
      { error: "Too many verification attempts. Sign in again later." },
      { status: 429, headers: { "Retry-After": String(throttle.retryAfterSeconds) } },
    );
  }

  const prisma = getPrisma();
  const challenge = await prisma.mfaLoginChallenge.findUnique({
    where: { tokenHash: identity },
    include: { user: { select: { id: true, name: true, email: true, mfaEnabled: true } } },
  });

  if (!challenge || challenge.expiresAt.getTime() <= Date.now() || challenge.attempts >= 5) {
    if (challenge) await prisma.mfaLoginChallenge.delete({ where: { id: challenge.id } }).catch(() => undefined);
    return NextResponse.json({ error: "This sign-in challenge expired. Sign in again." }, { status: 401 });
  }

  if (!(await verifyAndConsumeSecondFactor(challenge.userId, input.code))) {
    await prisma.mfaLoginChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });
    await recordThrottleFailure("mfa", request, identity);
    return NextResponse.json({ error: "Invalid authenticator or recovery code." }, { status: 401 });
  }

  await clearThrottle("mfa", request, identity);
  const session = await createSession(challenge.userId, request);
  await prisma.$transaction([
    prisma.mfaLoginChallenge.delete({ where: { id: challenge.id } }),
    prisma.user.update({ where: { id: challenge.userId }, data: { lastLoginAt: new Date() } }),
  ]);
  const response = NextResponse.json({ user: challenge.user });
  attachSessionCookie(response, request, session.token, session.expiresAt);
  return response;
}
