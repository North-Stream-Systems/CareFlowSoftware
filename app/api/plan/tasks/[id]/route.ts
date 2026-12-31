import { NextRequest, NextResponse } from "next/server";
import { fail, withUser } from "@/lib/plan/auth";
import { deleteTask, getTask, saveTasks } from "@/lib/plan/store";
import { cleanFields } from "@/lib/plan/types";

type Context = { params: { id: string } };

export const PATCH = (request: NextRequest, { params }: Context) =>
  withUser(request, async (user, body) => {
    const fields = cleanFields(body);
    if (!fields) return fail("Those details are not valid.", 400);
    const task = await getTask(params.id);
    if (!task) return fail("That task has been deleted.", 404);
    const next = { ...task, ...fields };
    if (next.status === "done" && task.status !== "done") {
      next.completedAt = new Date().toISOString();
      next.completedBy = user;
    } else if (next.status !== "done") {
      next.completedAt = null;
      next.completedBy = "";
    }
    await saveTasks([next]);
    return NextResponse.json({ task: next });
  });

export const DELETE = (request: NextRequest, { params }: Context) =>
  withUser(request, async () => {
    await deleteTask(params.id);
    return NextResponse.json({ ok: true });
  });
