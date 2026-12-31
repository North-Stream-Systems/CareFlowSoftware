import { NextRequest, NextResponse } from "next/server";
import { authReady, checkPassword, fail, setSession } from "@/lib/plan/auth";
import { countAttempt, storeReady } from "@/lib/plan/store";
import { PEOPLE } from "@/lib/plan/types";

export async function POST(request: NextRequest) {
  if (!authReady() || !storeReady()) return fail("The plan has not been set up yet.", 503);
  const body = (await request.json().catch(() => null)) as { name?: unknown; password?: unknown } | null;
  if (typeof body?.name !== "string" || typeof body.password !== "string" || !PEOPLE.includes(body.name)) {
    return fail("Choose your name and enter the password.", 400);
  }
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    if ((await countAttempt(`plan:login:${ip}`, 900)) > 10) {
      return fail("Too many attempts. Wait 15 minutes and try again.", 429);
    }
  } catch (error) {
    console.error("[plan]", error);
    return fail("The plan could not be reached. Try again.", 502);
  }
  if (!checkPassword(body.name, body.password)) return fail("That password is not right.", 401);
  const res = NextResponse.json({ ok: true });
  setSession(res, body.name);
  return res;
}
