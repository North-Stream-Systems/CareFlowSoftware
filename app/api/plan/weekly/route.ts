import { NextRequest, NextResponse } from "next/server";
import { currentUser, fail, same, withUser } from "@/lib/plan/auth";
import { claimOnce, getMeta, listTasks, release } from "@/lib/plan/store";
import { buildWeekly, emailReady, sendEmail } from "@/lib/plan/weekly";

export const dynamic = "force-dynamic";

const build = async () => {
  const [tasks, meta] = await Promise.all([listTasks(), getMeta()]);
  return buildWeekly(tasks, meta);
};

/** Vercel Cron calls this on Fridays (see vercel.json). A signed-in person gets a preview instead. */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET ?? "";
  const isCron = cronSecret.length >= 16 && same(request.headers.get("authorization") ?? "", `Bearer ${cronSecret}`);
  if (!isCron) {
    if (!currentUser()) return fail("Not allowed.", 401);
    return withUser(request, async () => {
      const { subject, text } = await build();
      return NextResponse.json({ subject, text, emailReady: emailReady() });
    });
  }
  if (!emailReady()) return fail("Email is not set up.", 503);
  const key = `plan:weekly:${new Date().toISOString().slice(0, 10)}`;
  let claimed = false;
  try {
    claimed = await claimOnce(key, 2 * 86400);
    if (!claimed) return NextResponse.json({ ok: true, skipped: "already sent today" });
    await sendEmail(await build());
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[plan]", error);
    if (claimed) await release(key).catch(() => {});
    return fail("The weekly email was not sent.", 502);
  }
}
