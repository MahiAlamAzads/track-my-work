import { NextResponse } from "next/server";
import { publicSignupEnabled } from "@/lib/auth/config";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { publicSignupEnabled: publicSignupEnabled() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
