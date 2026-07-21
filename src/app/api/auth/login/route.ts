import { NextResponse } from "next/server";
import { z } from "zod";
import { MFA_CHALLENGE_DURATION_MS } from "@/lib/auth/config";
import { randomToken, sha256 } from "@/lib/auth/crypto";
import { rejectCrossSiteRequest } from "@/lib/auth/http";
import { consumePasswordVerificationTime, verifyPassword } from "@/lib/auth/password";
import { clearThrottle, getThrottleStatus, recordThrottleFailure } from "@/lib/auth/rate-limit";
import { attachSessionCookie, createSession } from "@/lib/auth/session";
import { getPrisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  const crossSite = rejectCrossSiteRequest(request);
  if (crossSite) return crossSite;

  let input: z.infer<typeof schema>;
  try {
    input = schema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const email = input.email.toLowerCase();
  const throttle = await getThrottleStatus("login", request, email);
  if (throttle.blocked) {
    return NextResponse.json(
      { error: "Too many attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(throttle.retryAfterSeconds) } },
    );
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, passwordHash: true, mfaEnabled: true },
  });

  if (!user) {
    await consumePasswordVerificationTime(input.password);
    await recordThrottleFailure("login", request, email);
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  if (!(await verifyPassword(input.password, user.passwordHash))) {
    await recordThrottleFailure("login", request, email);
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  await clearThrottle("login", request, email);

  if (user.mfaEnabled) {
    const challengeToken = randomToken(32);
    await prisma.mfaLoginChallenge.deleteMany({
      where: { OR: [{ userId: user.id }, { expiresAt: { lt: new Date() } }] },
    });
    await prisma.mfaLoginChallenge.create({
      data: {
        id: crypto.randomUUID(),
        userId: user.id,
        tokenHash: sha256(challengeToken),
        expiresAt: new Date(Date.now() + MFA_CHALLENGE_DURATION_MS),
      },
    });
    return NextResponse.json({ mfaRequired: true, challengeToken });
  }

  const session = await createSession(user.id, request);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const response = NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, mfaEnabled: user.mfaEnabled },
  });
  attachSessionCookie(response, request, session.token, session.expiresAt);
  return response;
}
