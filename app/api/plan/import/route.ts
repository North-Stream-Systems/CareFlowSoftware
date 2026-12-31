import { NextRequest, NextResponse } from "next/server";
import { fail, withUser } from "@/lib/plan/auth";
import { listTasks, saveMeta, saveTasks } from "@/lib/plan/store";
import { cleanFields, isGoLive, newTask, type Task } from "@/lib/plan/types";

/** Loads a starting list from a file. Only works while the plan is empty, so it can't overwrite work. */
export const POST = (request: NextRequest) =>
  withUser(request, async (user, body) => {
    const input = body as { tasks?: unknown; goLive?: unknown } | null;
    if (!Array.isArray(input?.tasks) || !input.tasks.length || input.tasks.length > 500) {
      return fail("That file does not contain a task list.", 400);
    }
    if ((await listTasks()).length) return fail("The plan already has tasks, so nothing was imported.", 409);
    const tasks: Task[] = [];
    for (const row of input.tasks) {
      const fields = cleanFields(row);
      if (!fields?.title || !fields.section) return fail(`Task ${tasks.length + 1} in that file is not valid.`, 400);
      tasks.push(newTask(fields, user));
    }
    await saveTasks(tasks);
    if (typeof input.goLive === "string" && isGoLive(input.goLive)) await saveMeta({ goLive: input.goLive });
    return NextResponse.json({ count: tasks.length }, { status: 201 });
  });
