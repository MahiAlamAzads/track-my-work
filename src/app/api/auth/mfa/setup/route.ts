import { NextResponse } from "next/server";
import { z } from "zod";
import { APP_ISSUER, MFA_PENDING_DURATION_MS } from "@/lib/auth/config";
import { encryptSecret } from "@/lib/auth/crypto";
import { rejectCrossSiteRequest } from "@/lib/auth/http";
import { verifyPassword } from "@/lib/auth/password";
import { getAuthenticatedSession } from "@/lib/auth/session";
import { buildOtpAuthUri, generateTotpSecret } from "@/lib/auth/totp";
import { getPrisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ currentPassword: z.string().min(1).max(128) });

export async function POST(request: Request) {
  const crossSite = rejectCrossSiteRequest(request);
  if (crossSite) return crossSite;
  const session = await getAuthenticatedSession(request);
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let input: z.infer<typeof schema>;
  try {
    input = schema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Enter your current password." }, { status: 400 });
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { passwordHash: true, mfaEnabled: true },
  });
  if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash))) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
  }
  if (user.mfaEnabled) {
    return NextResponse.json({ error: "Authenticator MFA is already enabled." }, { status: 409 });
  }

  try {
    const secret = generateTotpSecret();
    const uri = buildOtpAuthUri(session.user.email, secret, APP_ISSUER);
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        mfaPendingSecretEncrypted: encryptSecret(secret),
        mfaPendingCreatedAt: new Date(),
      },
    });
    return NextResponse.json({
      secret,
      otpAuthUri: uri,
      expiresInSeconds: Math.floor(MFA_PENDING_DURATION_MS / 1000),
    });
  } catch (error) {
    console.error("MFA setup failed", error);
    return NextResponse.json(
      { error: "MFA encryption is not configured correctly on the server." },
      { status: 503 },
    );
  }
}
