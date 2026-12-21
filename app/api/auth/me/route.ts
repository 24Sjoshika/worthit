import { NextResponse } from "next/server";
import { getSessionSummary } from "@/lib/auth";

export async function GET() {
  const summary = await getSessionSummary();
  return NextResponse.json({ user: summary?.user ?? null, session: summary });
}
