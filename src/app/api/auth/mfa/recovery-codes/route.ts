import { NextResponse } from "next/server";
import { z } from "zod";
import { hashRecoveryCode } from "@/lib/auth/crypto";
import { rejectCrossSiteRequest } from "@/lib/auth/http";
import { verifyAndConsumeSecondFactor } from "@/lib/auth/mfa";
import { verifyPassword } from "@/lib/auth/password";
import { getAuthenticatedSession } from "@/lib/auth/session";
import { generateRecoveryCodes } from "@/lib/auth/totp";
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
    return NextResponse.json({ error: "Enable authenticator MFA first." }, { status: 409 });
  }
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
  }
  if (!(await verifyAndConsumeSecondFactor(session.user.id, input.code))) {
    return NextResponse.json({ error: "Invalid authenticator or recovery code." }, { status: 401 });
  }

  const recoveryCodes = generateRecoveryCodes();
  await prisma.$transaction([
    prisma.mfaRecoveryCode.deleteMany({ where: { userId: session.user.id } }),
    prisma.mfaRecoveryCode.createMany({
      data: recoveryCodes.map((recoveryCode) => ({
        id: crypto.randomUUID(),
        userId: session.user.id,
        codeHash: hashRecoveryCode(recoveryCode),
      })),
    }),
  ]);
  return NextResponse.json({ recoveryCodes });
}
