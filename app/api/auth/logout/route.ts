import { NextResponse } from "next/server";
import { clearAuthCookie, getOrCreateSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST() {
  try {
    const session = await getOrCreateSession(false);
    await prisma.visitorSession.update({
      where: { id: session.id },
      data: { userId: null },
    });
    await clearAuthCookie();
    return NextResponse.json({ ok: true });
  } catch {
    await clearAuthCookie();
    return NextResponse.json({ ok: true });
  }
}
