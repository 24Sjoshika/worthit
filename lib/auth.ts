import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import crypto from "node:crypto";
import { prisma } from "./db";
import { PRIORITY_PRESETS, type PriorityWeights, type SessionState, type SortMode } from "./types";

const SESSION_COOKIE = "worthit_sid";
const AUTH_COOKIE = "worthit_auth";

function getSecret(): Uint8Array {
  const envSecret = process.env.AUTH_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return new TextEncoder().encode(envSecret);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set to at least 16 characters in production.");
  }
  return new TextEncoder().encode("worthit-local-dev-only-secret-min-32-chars");
}

export async function signAuthToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecret());
}

export async function verifyAuthToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function setAuthCookie(userId: string) {
  const token = await signAuthToken(userId);
  const store = await cookies();
  store.set(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearAuthCookie() {
  const store = await cookies();
  store.delete(AUTH_COOKIE);
}

export function normalizeWeights(raw: unknown): PriorityWeights {
  if (!raw || typeof raw !== "object") return PRIORITY_PRESETS.best;
  const r = raw as Record<string, unknown>;
  const price = Math.max(0, Number(r.price ?? 40));
  const speed = Math.max(0, Number(r.speed ?? 20));
  const rating = Math.max(0, Number(r.rating ?? 25));
  const convenience = Math.max(0, Number(r.convenience ?? 15));
  const total = price + speed + rating + convenience;
  if (total <= 0) return PRIORITY_PRESETS.best;
  return {
    price: Math.round((price / total) * 100),
    speed: Math.round((speed / total) * 100),
    rating: Math.round((rating / total) * 100),
    convenience: Math.round((convenience / total) * 100),
  };
}

/**
 * Returns the active VisitorSession persisted in PostgreSQL via HttpOnly cookie.
 * Zero localStorage or sessionStorage is ever used on the client.
 */
export async function getOrCreateSession(createCookie = true) {
  const store = await cookies();
  const authCookie = store.get(AUTH_COOKIE)?.value;
  const authenticatedUserId = authCookie ? await verifyAuthToken(authCookie) : null;

  let sidToken = store.get(SESSION_COOKIE)?.value;
  let session = sidToken
    ? await prisma.visitorSession.findUnique({
        where: { token: sidToken },
        include: { user: true },
      })
    : null;

  if (session && session.expiresAt.getTime() < Date.now()) {
    session = null;
  }

  if (!session) {
    sidToken = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 60);
    session = await prisma.visitorSession.create({
      data: {
        token: sidToken,
        userId: authenticatedUserId,
        selectedCity: "bengaluru",
        priorityPreset: "best",
        weights: PRIORITY_PRESETS.best as unknown as object,
        dietaryFilter: "ALL",
        expiresAt,
      },
      include: { user: true },
    });

    if (createCookie) {
      try {
        store.set(SESSION_COOKIE, sidToken, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 60,
        });
      } catch {
        // Server Components cannot mutate cookies; API routes always set it.
      }
    }
  } else if (authenticatedUserId && session.userId !== authenticatedUserId) {
    session = await prisma.visitorSession.update({
      where: { id: session.id },
      data: { userId: authenticatedUserId },
      include: { user: true },
    });
  } else if (!authenticatedUserId && session.userId) {
    session = await prisma.visitorSession.update({
      where: { id: session.id },
      data: { userId: null },
      include: { user: true },
    });
  }

  return session;
}

export async function getSessionSummary(): Promise<SessionState | null> {
  try {
    const session = await getOrCreateSession(false);
    const [savedCount, cartCount, savingsCount] = await Promise.all([
      prisma.savedItem.count({ where: { sessionId: session.id } }),
      prisma.cartItem.count({ where: { sessionId: session.id } }),
      prisma.savingsRecord.count({ where: { sessionId: session.id } }),
    ]);

    return {
      sessionId: session.id,
      selectedCity: session.selectedCity,
      priorityPreset: (session.priorityPreset as SortMode) || "best",
      weights: normalizeWeights(session.weights),
      dietaryFilter: session.dietaryFilter,
      user: session.user
        ? {
            id: session.user.id,
            email: session.user.email,
            name: session.user.name,
            defaultCity: session.user.defaultCity,
            preferences: normalizeWeights(session.user.preferences),
          }
        : null,
      savedCount,
      cartCount,
      hasSavings: savingsCount > 0,
    };
  } catch {
    return null;
  }
}
