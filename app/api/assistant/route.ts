import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { runAssistantQuery } from "@/lib/assistant-engine";

const askSchema = z.object({
  query: z.string().min(1).max(500),
  threadId: z.string().optional(),
  overridePreferences: z
    .object({
      budget: z.number().nullable().optional(),
      city: z.string().nullable().optional(),
      dietary: z.string().nullable().optional(),
      travelers: z.number().nullable().optional(),
      nights: z.number().nullable().optional(),
      sortMode: z.enum(["best", "cheapest", "fastest", "highest_rated", "custom"]).optional(),
    })
    .optional(),
});

export async function GET() {
  try {
    const session = await getOrCreateSession(true);
    const threads = await prisma.assistantThread.findMany({
      where: { sessionId: session.id },
      orderBy: { updatedAt: "desc" },
      take: 10,
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
          take: 40,
        },
      },
    });
    return NextResponse.json({ threads });
  } catch (err) {
    console.error("GET /api/assistant error:", err);
    return NextResponse.json({ error: "Failed to load assistant history" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = askSchema.parse(await req.json());
    const session = await getOrCreateSession(true);

    let thread = body.threadId
      ? await prisma.assistantThread.findFirst({
          where: { id: body.threadId, sessionId: session.id },
        })
      : null;

    if (!thread) {
      thread = await prisma.assistantThread.create({
        data: {
          sessionId: session.id,
          userId: session.userId,
          title: body.query.slice(0, 60),
          context: {},
        },
      });
    }

    await prisma.assistantMessage.create({
      data: {
        threadId: thread.id,
        role: "USER",
        content: body.query,
      },
    });

    // Inherit prior turn context (budget, city, dietary) on refinement follow-ups
    let inheritedPrefs = body.overridePreferences ? { ...body.overridePreferences } : {};
    if (thread && body.threadId) {
      const prevAssistant = await prisma.assistantMessage.findFirst({
        where: { threadId: thread.id, role: "ASSISTANT" },
        orderBy: { createdAt: "desc" },
      });
      const prevPayload = prevAssistant?.structuredPayload as
        | { extractedPreferences?: { budget?: number | null; city?: string | null; dietary?: string | null } }
        | null
        | undefined;
      const prevPrefs = prevPayload?.extractedPreferences;
      const lowerQ = body.query.toLowerCase();
      const isRefinement =
        lowerQ.includes("only") ||
        lowerQ.includes("sort by") ||
        lowerQ.includes("re-rank") ||
        lowerQ.includes("cheapest") ||
        lowerQ.includes("fastest") ||
        lowerQ.includes("highest");
      if (isRefinement && prevPrefs) {
        inheritedPrefs = {
          ...(prevPrefs.budget && inheritedPrefs.budget === undefined ? { budget: prevPrefs.budget } : {}),
          ...(prevPrefs.city && inheritedPrefs.city === undefined ? { city: prevPrefs.city } : {}),
          ...inheritedPrefs,
        };
      }
    }

    const result = await runAssistantQuery({
      query: body.query,
      defaultCity: session.selectedCity,
      sessionId: session.id,
      overridePreferences: inheritedPrefs,
    });

    const assistantMsg = await prisma.assistantMessage.create({
      data: {
        threadId: thread.id,
        role: "ASSISTANT",
        content: result.text,
        structuredPayload: result.payload as unknown as object,
      },
    });

    await prisma.assistantThread.update({
      where: { id: thread.id },
      data: { updatedAt: new Date() },
    });

    return NextResponse.json({
      threadId: thread.id,
      message: assistantMsg,
    });
  } catch (err) {
    if (err instanceof z.ZodError || err instanceof SyntaxError) {
      return NextResponse.json({ error: "Enter a message to search." }, { status: 400 });
    }
    console.error("POST /api/assistant error:", err);
    return NextResponse.json({ error: "Unable to process assistant request." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const threadId = searchParams.get("threadId");
    const session = await getOrCreateSession(true);
    if (threadId) {
      await prisma.assistantThread.deleteMany({ where: { id: threadId, sessionId: session.id } });
    } else {
      await prisma.assistantThread.deleteMany({ where: { sessionId: session.id } });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/assistant error:", err);
    return NextResponse.json({ error: "Unable to clear assistant thread." }, { status: 500 });
  }
}
