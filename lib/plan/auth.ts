import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { PEOPLE } from "./types";

export const COOKIE = "plan_session";
const DAYS = 30;

const password = () => process.env.PLAN_PASSWORD ?? "";
const secret = () => process.env.PLAN_SESSION_SECRET ?? "";

/** Refuses to run with a short password or secret, so the plan can't go live unprotected. */
export const authReady = () => password().length >= 12 && secret().length >= 32;

const digest = (v: string) => createHash("sha256").update(v).digest();
export const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

// The password is part of the key, so changing it signs everyone out.
const sign = (body: string) => createHmac("sha256", `${secret()}:${password()}`).update(body).digest("base64url");

export const checkPassword = (given: string) => authReady() && same(given, password());

export function setSession(res: NextResponse, name: string) {
  const body = Buffer.from(JSON.stringify({ name, exp: Date.now() + DAYS * 864e5 })).toString("base64url");
  res.cookies.set(COOKIE, `${body}.${sign(body)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: DAYS * 86400,
  });
}

/** The signed-in person's name, or null. */
export function currentUser(): string | null {
  if (!authReady()) return null;
  const [body, mac] = (cookies().get(COOKIE)?.value ?? "").split(".");
  if (!body || !mac || !same(mac, sign(body))) return null;
  try {
    const { name, exp } = JSON.parse(Buffer.from(body, "base64url").toString()) as { name: string; exp: number };
    return exp > Date.now() && PEOPLE.includes(name) ? name : null;
  } catch {
    return null;
  }
}

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Wraps a signed-in endpoint: checks the session, reads JSON and turns crashes into a clean error. */
export async function withUser(
  request: NextRequest,
  run: (user: string, body: unknown) => Promise<NextResponse>,
): Promise<NextResponse> {
  const user = currentUser();
  if (!user) return fail("Please sign in again.", 401);
  let body: unknown = null;
  if (request.method !== "GET" && request.method !== "DELETE") {
    if (!request.headers.get("content-type")?.includes("application/json")) return fail("Expected JSON.", 415);
    try {
      body = await request.json();
    } catch {
      return fail("That could not be read.", 400);
    }
  }
  try {
    return await run(user, body);
  } catch (error) {
    console.error("[plan]", error);
    return fail("The plan could not be saved or loaded. Try again.", 502);
  }
}
