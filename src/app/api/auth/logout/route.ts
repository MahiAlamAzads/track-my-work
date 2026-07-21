import { NextResponse } from "next/server";
import { rejectCrossSiteRequest } from "@/lib/auth/http";
import { clearSessionCookie, revokeCurrentSession } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const crossSite = rejectCrossSiteRequest(request);
  if (crossSite) return crossSite;
  await revokeCurrentSession(request);
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response, request);
  return response;
}
