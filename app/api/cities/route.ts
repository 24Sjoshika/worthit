import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const cities = await prisma.city.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ cities });
  } catch (err) {
    console.error("GET /api/cities error:", err);
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }
}
