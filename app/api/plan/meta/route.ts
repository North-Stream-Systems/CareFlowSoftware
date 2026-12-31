import { NextRequest, NextResponse } from "next/server";
import { fail, withUser } from "@/lib/plan/auth";
import { saveMeta } from "@/lib/plan/store";
import { isGoLive } from "@/lib/plan/types";

export const PUT = (request: NextRequest) =>
  withUser(request, async (_user, body) => {
    const goLive = (body as { goLive?: unknown } | null)?.goLive;
    if (typeof goLive !== "string" || !isGoLive(goLive)) return fail("That date is not valid.", 400);
    await saveMeta({ goLive });
    return NextResponse.json({ meta: { goLive } });
  });
