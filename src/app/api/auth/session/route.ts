import { NextResponse } from "next/server";
import { clearSessionCookie, getAuthenticatedSession } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getAuthenticatedSession(request);
  if (!session) {
    const response = NextResponse.json({ user: null }, { status: 401 });
    clearSessionCookie(response, request);
    return response;
  }
  return NextResponse.json(
    { user: session.user },
    { headers: { "Cache-Control": "no-store" } },
  );
}
