import { NextResponse } from "next/server";
import { z } from "zod";
import { publicSignupEnabled } from "@/lib/auth/config";
import { rejectCrossSiteRequest } from "@/lib/auth/http";
import { hashPassword } from "@/lib/auth/password";
import { getThrottleStatus, recordThrottleFailure } from "@/lib/auth/rate-limit";
import { attachSessionCookie, createSession } from "@/lib/auth/session";
import { getPrisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(320),
  password: z.string().min(10).max(128),
});

export async function POST(request: Request) {
  const crossSite = rejectCrossSiteRequest(request);
  if (crossSite) return crossSite;
  if (!publicSignupEnabled()) {
    return NextResponse.json({ error: "New account registration is disabled." }, { status: 403 });
  }

  let input: z.infer<typeof schema>;
  try {
    input = schema.parse(await request.json());
  } catch (error) {
    const details = error instanceof z.ZodError ? error.issues[0]?.message : "Invalid request.";
    return NextResponse.json({ error: details ?? "Invalid request." }, { status: 400 });
  }

  const email = input.email.toLowerCase();
  const throttle = await getThrottleStatus("register", request, "public-signup");
  if (throttle.blocked) {
    return NextResponse.json(
      { error: "Too many account registrations. Try again later." },
      { status: 429, headers: { "Retry-After": String(throttle.retryAfterSeconds) } },
    );
  }

  const prisma = getPrisma();
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    await recordThrottleFailure("register", request, "public-signup");
    return NextResponse.json({ error: "An account already exists for this email." }, { status: 409 });
  }

  try {
    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: {
        id: crypto.randomUUID(),
        name: input.name,
        email,
        passwordHash,
      },
      select: { id: true, name: true, email: true, mfaEnabled: true },
    });
    await recordThrottleFailure("register", request, "public-signup");
    const session = await createSession(user.id, request);
    const response = NextResponse.json({ user }, { status: 201 });
    attachSessionCookie(response, request, session.token, session.expiresAt);
    return response;
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "An account already exists for this email." }, { status: 409 });
    }
    console.error("FocusLog registration failed", error);
    return NextResponse.json({ error: "The account could not be created." }, { status: 500 });
  }
}
