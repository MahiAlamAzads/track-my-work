import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const isoDate = z.string().datetime({ offset: true });

const projectPayloadSchema = z.object({
  id: z.string().min(1).max(200),
  name: z.string().min(1).max(120),
  color: z.string().min(4).max(16),
  description: z.string().max(500).nullable(),
  clientUpdatedAt: isoDate,
  deletedAt: isoDate.nullable(),
  createdAt: isoDate,
  updatedAt: isoDate,
});

const sessionPayloadSchema = z.object({
  id: z.string().min(1).max(200),
  projectId: z.string().min(1).max(200),
  projectNameSnapshot: z.string().min(1).max(120),
  projectColorSnapshot: z.string().min(4).max(16),
  startedAt: isoDate,
  endedAt: isoDate,
  durationSeconds: z.number().int().min(1).max(60 * 60 * 24 * 30),
  notes: z.string().max(20_000).nullable(),
  clientUpdatedAt: isoDate,
  deletedAt: isoDate.nullable(),
  createdAt: isoDate,
  updatedAt: isoDate,
});

const requestSchema = z.object({
  deviceId: z.string().uuid(),
  cursor: z.string().regex(/^\d+$/),
  mutations: z.array(z.object({
    id: z.string().uuid(),
    entityType: z.enum(["project", "session"]),
    entityId: z.string().min(1).max(200),
    operation: z.enum(["upsert", "delete"]),
    payload: z.record(z.string(), z.unknown()),
    createdAt: isoDate,
  })).max(100),
});

function authorize(request: Request): boolean {
  const configuredSecret = process.env.SYNC_SECRET;
  if (!configuredSecret || configuredSecret.length < 16) return false;

  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return false;
  const provided = header.slice(7);

  const expectedBuffer = Buffer.from(configuredSecret);
  const providedBuffer = Buffer.from(provided);
  return expectedBuffer.length === providedBuffer.length && timingSafeEqual(expectedBuffer, providedBuffer);
}

function serializeProject(project: {
  id: string;
  name: string;
  color: string;
  description: string | null;
  clientUpdatedAt: Date;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    ...project,
    clientUpdatedAt: project.clientUpdatedAt.toISOString(),
    deletedAt: project.deletedAt?.toISOString() ?? null,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

function serializeSession(session: {
  id: string;
  projectId: string;
  projectNameSnapshot: string;
  projectColorSnapshot: string;
  startedAt: Date;
  endedAt: Date;
  durationSeconds: number;
  notes: string | null;
  clientUpdatedAt: Date;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    ...session,
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt.toISOString(),
    clientUpdatedAt: session.clientUpdatedAt.toISOString(),
    deletedAt: session.deletedAt?.toISOString() ?? null,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
  };
}

export async function POST(request: Request) {
  if (!process.env.SYNC_SECRET || process.env.SYNC_SECRET.length < 16) {
    return NextResponse.json({ error: "Cloud sync is not configured on this server." }, { status: 503 });
  }
  if (!authorize(request)) {
    return NextResponse.json({ error: "Invalid sync key." }, { status: 401 });
  }

  let parsed: z.infer<typeof requestSchema>;
  try {
    parsed = requestSchema.parse(await request.json());
  } catch (error) {
    const details = error instanceof z.ZodError ? error.issues.map((issue) => issue.message).join(", ") : "Invalid JSON body.";
    return NextResponse.json({ error: details }, { status: 400 });
  }

  try {
    const prisma = getPrisma();
    const result = await prisma.$transaction(async (transaction) => {
      const acceptedMutationIds: string[] = [];

      for (const mutation of parsed.mutations) {
        const claim = await transaction.syncMutation.createMany({
          data: [{ id: mutation.id, deviceId: parsed.deviceId }],
          skipDuplicates: true,
        });
        acceptedMutationIds.push(mutation.id);
        if (claim.count === 0) continue;

        if (mutation.entityType === "project") {
          const payload = projectPayloadSchema.parse(mutation.payload);
          const project = await transaction.project.upsert({
            where: { id: payload.id },
            create: {
              id: payload.id,
              name: payload.name,
              color: payload.color,
              description: payload.description,
              clientUpdatedAt: new Date(payload.clientUpdatedAt),
              deletedAt: payload.deletedAt ? new Date(payload.deletedAt) : null,
              createdAt: new Date(payload.createdAt),
            },
            update: {
              name: payload.name,
              color: payload.color,
              description: payload.description,
              clientUpdatedAt: new Date(payload.clientUpdatedAt),
              deletedAt: payload.deletedAt ? new Date(payload.deletedAt) : null,
            },
          });
          await transaction.syncEvent.create({
            data: {
              entityType: "project",
              entityId: project.id,
              operation: project.deletedAt ? "delete" : "upsert",
              payload: serializeProject(project),
            },
          });
        } else {
          const payload = sessionPayloadSchema.parse(mutation.payload);
          const session = await transaction.workSession.upsert({
            where: { id: payload.id },
            create: {
              id: payload.id,
              projectId: payload.projectId,
              projectNameSnapshot: payload.projectNameSnapshot,
              projectColorSnapshot: payload.projectColorSnapshot,
              startedAt: new Date(payload.startedAt),
              endedAt: new Date(payload.endedAt),
              durationSeconds: payload.durationSeconds,
              notes: payload.notes,
              clientUpdatedAt: new Date(payload.clientUpdatedAt),
              deletedAt: payload.deletedAt ? new Date(payload.deletedAt) : null,
              createdAt: new Date(payload.createdAt),
            },
            update: {
              projectId: payload.projectId,
              projectNameSnapshot: payload.projectNameSnapshot,
              projectColorSnapshot: payload.projectColorSnapshot,
              startedAt: new Date(payload.startedAt),
              endedAt: new Date(payload.endedAt),
              durationSeconds: payload.durationSeconds,
              notes: payload.notes,
              clientUpdatedAt: new Date(payload.clientUpdatedAt),
              deletedAt: payload.deletedAt ? new Date(payload.deletedAt) : null,
            },
          });
          await transaction.syncEvent.create({
            data: {
              entityType: "session",
              entityId: session.id,
              operation: session.deletedAt ? "delete" : "upsert",
              payload: serializeSession(session),
            },
          });
        }
      }

      const cursor = BigInt(parsed.cursor);
      const fetchedEvents = await transaction.syncEvent.findMany({
        where: { seq: { gt: cursor } },
        orderBy: { seq: "asc" },
        take: 501,
      });
      const hasMore = fetchedEvents.length > 500;
      const events = fetchedEvents.slice(0, 500);
      const nextCursor = events.at(-1)?.seq.toString() ?? parsed.cursor;

      return {
        acceptedMutationIds,
        events: events.map((event: { seq: bigint; entityType: string; entityId: string; operation: string; payload: unknown }) => ({
          seq: event.seq.toString(),
          entityType: event.entityType,
          entityId: event.entityId,
          operation: event.operation,
          payload: event.payload,
        })),
        nextCursor,
        hasMore,
      };
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("FocusLog sync failed", error);
    return NextResponse.json({ error: "The sync request could not be completed." }, { status: 500 });
  }
}
