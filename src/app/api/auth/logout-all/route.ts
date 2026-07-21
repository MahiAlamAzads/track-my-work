import { NextResponse } from "next/server";
import { rejectCrossSiteRequest } from "@/lib/auth/http";
import { clearSessionCookie, getAuthenticatedSession } from "@/lib/auth/session";
import { getPrisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const crossSite = rejectCrossSiteRequest(request);
  if (crossSite) return crossSite;
  const session = await getAuthenticatedSession(request);
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  await getPrisma().authSession.deleteMany({ where: { userId: session.user.id } });
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response, request);
  return response;
}
