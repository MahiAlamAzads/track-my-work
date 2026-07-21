import { NextResponse } from "next/server";
import { z } from "zod";
import { rejectCrossSiteRequest } from "@/lib/auth/http";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { getAuthenticatedSession } from "@/lib/auth/session";
import { getPrisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10).max(128),
});

export async function POST(request: Request) {
  const crossSite = rejectCrossSiteRequest(request);
  if (crossSite) return crossSite;
  const session = await getAuthenticatedSession(request);
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let input: z.infer<typeof schema>;
  try {
    input = schema.parse(await request.json());
  } catch (error) {
    const details = error instanceof z.ZodError ? error.issues[0]?.message : "Invalid request.";
    return NextResponse.json({ error: details ?? "Invalid request." }, { status: 400 });
  }
  if (input.currentPassword === input.newPassword) {
    return NextResponse.json({ error: "Choose a different new password." }, { status: 400 });
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { passwordHash: true },
  });
  if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash))) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
  }

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: session.user.id },
      data: { passwordHash, passwordChangedAt: new Date() },
    }),
    prisma.authSession.deleteMany({
      where: { userId: session.user.id, id: { not: session.sessionId } },
    }),
  ]);
  return NextResponse.json({ ok: true });
}
