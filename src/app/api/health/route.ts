import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({ ok: true, service: "focuslog", time: new Date().toISOString() });
}
