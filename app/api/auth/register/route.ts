import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getOrCreateSession, setAuthCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(100),
  defaultCity: z.string().min(2).max(40).optional(),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`register:${ip}`, 8, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please wait a moment and try again." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }
    const data = registerSchema.parse(await req.json());
    const email = data.email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const session = await getOrCreateSession(true);

    const user = await prisma.user.create({
      data: {
        name: data.name.trim(),
        email,
        passwordHash,
        defaultCity: (data.defaultCity || session.selectedCity || "bengaluru").toLowerCase(),
        preferences: (session.weights ?? { price: 38, speed: 20, rating: 27, convenience: 15 }) as object,
      },
    });

    await prisma.visitorSession.update({
      where: { id: session.id },
      data: { userId: user.id, selectedCity: user.defaultCity },
    });

    await setAuthCookie(user.id);

    return NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          defaultCity: user.defaultCity,
          preferences: user.preferences,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Please enter a valid name, email, and 8+ character password." }, { status: 400 });
    }
    console.error("POST /api/auth/register error:", err);
    return NextResponse.json({ error: "Unable to create account right now." }, { status: 500 });
  }
}
