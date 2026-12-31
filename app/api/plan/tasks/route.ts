import { NextRequest, NextResponse } from "next/server";
import { fail, withUser } from "@/lib/plan/auth";
import { getMeta, listTasks, saveTasks } from "@/lib/plan/store";
import { cleanFields, newTask } from "@/lib/plan/types";

export const dynamic = "force-dynamic";

export const GET = (request: NextRequest) =>
  withUser(request, async () => {
    const [tasks, meta] = await Promise.all([listTasks(), getMeta()]);
    return NextResponse.json({ tasks, meta });
  });

export const POST = (request: NextRequest) =>
  withUser(request, async (user, body) => {
    const fields = cleanFields(body);
    if (!fields?.title || !fields.section) return fail("A task needs a title and a heading.", 400);
    const task = newTask(fields, user);
    await saveTasks([task]);
    return NextResponse.json({ task }, { status: 201 });
  });
