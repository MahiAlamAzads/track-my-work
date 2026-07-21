import { NextResponse } from "next/server";
import { z } from "zod";
import { MFA_PENDING_DURATION_MS } from "@/lib/auth/config";
import { decryptSecret, hashRecoveryCode } from "@/lib/auth/crypto";
import { rejectCrossSiteRequest } from "@/lib/auth/http";
import { getAuthenticatedSession } from "@/lib/auth/session";
import { generateRecoveryCodes, verifyTotp } from "@/lib/auth/totp";
import { getPrisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ code: z.string().trim().regex(/^\d{6}$/) });

export async function POST(request: Request) {
  const crossSite = rejectCrossSiteRequest(request);
  if (crossSite) return crossSite;
  const session = await getAuthenticatedSession(request);
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let input: z.infer<typeof schema>;
  try {
    input = schema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Enter the six-digit authenticator code." }, { status: 400 });
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      mfaEnabled: true,
      mfaPendingSecretEncrypted: true,
      mfaPendingCreatedAt: true,
    },
  });
  if (!user || user.mfaEnabled) {
    return NextResponse.json({ error: "MFA setup is not available." }, { status: 409 });
  }
  if (
    !user.mfaPendingSecretEncrypted ||
    !user.mfaPendingCreatedAt ||
    Date.now() - user.mfaPendingCreatedAt.getTime() > MFA_PENDING_DURATION_MS
  ) {
    return NextResponse.json({ error: "MFA setup expired. Start again." }, { status: 410 });
  }

  try {
    const secret = decryptSecret(user.mfaPendingSecretEncrypted);
    const counter = verifyTotp(secret, input.code, { lastUsedCounter: null });
    if (counter === null) {
      return NextResponse.json({ error: "The authenticator code is invalid." }, { status: 401 });
    }
    const recoveryCodes = generateRecoveryCodes();
    await prisma.$transaction([
      prisma.user.update({
        where: { id: session.user.id },
        data: {
          mfaEnabled: true,
          mfaSecretEncrypted: user.mfaPendingSecretEncrypted,
          mfaPendingSecretEncrypted: null,
          mfaPendingCreatedAt: null,
          mfaLastUsedCounter: counter,
        },
      }),
      prisma.mfaRecoveryCode.deleteMany({ where: { userId: session.user.id } }),
      prisma.mfaRecoveryCode.createMany({
        data: recoveryCodes.map((code) => ({
          id: crypto.randomUUID(),
          userId: session.user.id,
          codeHash: hashRecoveryCode(code),
        })),
      }),
      prisma.authSession.deleteMany({
        where: { userId: session.user.id, id: { not: session.sessionId } },
      }),
    ]);
    return NextResponse.json({ recoveryCodes });
  } catch (error) {
    console.error("MFA enable failed", error);
    return NextResponse.json({ error: "MFA could not be enabled." }, { status: 500 });
  }
}
