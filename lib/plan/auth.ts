import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { signingSecret, storeReady } from "./store";
import { PEOPLE } from "./types";

export const COOKIE = "plan_session";
const DAYS = 30;

// One account each. Passwords are set in Vercel, e.g. PLAN_PASSWORD_CAMERON.
const password = (name: string) =>
  PEOPLE.includes(name) ? process.env[`PLAN_PASSWORD_${name.toUpperCase()}`] ?? "" : "";

/** Every account needs a password of 8 or more characters before the page switches on. */
export const authReady = () => PEOPLE.every((name) => password(name).length >= 8);

const digest = (v: string) => createHash("sha256").update(v).digest();
export const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

// Signed with the database token, which only the server knows. The person's password is
// part of the key too, so changing it signs that person out everywhere.
const sign = (body: string, name: string) =>
  createHmac("sha256", `${signingSecret()}:${password(name)}`).update(body).digest("base64url");

export const checkPassword = (name: string, given: string) => authReady() && same(given, password(name));

export function setSession(res: NextResponse, name: string) {
  const body = Buffer.from(JSON.stringify({ name, exp: Date.now() + DAYS * 864e5 })).toString("base64url");
  res.cookies.set(COOKIE, `${body}.${sign(body, name)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: DAYS * 86400,
  });
}

/** The signed-in person's name, or null. */
export function currentUser(): string | null {
  if (!authReady() || !storeReady()) return null;
  const [body, mac] = (cookies().get(COOKIE)?.value ?? "").split(".");
  if (!body || !mac) return null;
  try {
    const { name, exp } = JSON.parse(Buffer.from(body, "base64url").toString()) as { name: string; exp: number };
    return PEOPLE.includes(name) && same(mac, sign(body, name)) && exp > Date.now() ? name : null;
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
