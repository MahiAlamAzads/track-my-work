import { NextResponse } from "next/server";
import { z } from "zod";
import { rejectCrossSiteRequest } from "@/lib/auth/http";
import { verifyAndConsumeSecondFactor } from "@/lib/auth/mfa";
import { verifyPassword } from "@/lib/auth/password";
import { getAuthenticatedSession } from "@/lib/auth/session";
import { getPrisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  currentPassword: z.string().min(1).max(128),
  code: z.string().trim().min(6).max(32),
});

export async function POST(request: Request) {
  const crossSite = rejectCrossSiteRequest(request);
  if (crossSite) return crossSite;
  const session = await getAuthenticatedSession(request);
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let input: z.infer<typeof schema>;
  try {
    input = schema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Enter your password and MFA code." }, { status: 400 });
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { passwordHash: true, mfaEnabled: true },
  });
  if (!user?.mfaEnabled) {
    return NextResponse.json({ error: "Authenticator MFA is not enabled." }, { status: 409 });
  }
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
  }
  if (!(await verifyAndConsumeSecondFactor(session.user.id, input.code))) {
    return NextResponse.json({ error: "Invalid authenticator or recovery code." }, { status: 401 });
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: session.user.id },
      data: {
        mfaEnabled: false,
        mfaSecretEncrypted: null,
        mfaPendingSecretEncrypted: null,
        mfaPendingCreatedAt: null,
        mfaLastUsedCounter: null,
      },
    }),
    prisma.mfaRecoveryCode.deleteMany({ where: { userId: session.user.id } }),
    prisma.authSession.deleteMany({
      where: { userId: session.user.id, id: { not: session.sessionId } },
    }),
  ]);
  return NextResponse.json({ ok: true });
}
