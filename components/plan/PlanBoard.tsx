"use client";

import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Button } from "@/components/ui/Button";
import { SECTIONS, type Meta, type Status, type Task } from "@/lib/plan/types";
import { TaskForm } from "./TaskForm";
import { WeeklyPreview } from "./WeeklyPreview";
import { field } from "./styles";

const today = () => new Date().toLocaleDateString("en-CA");
const nice = (s: string) =>
  new Date(`${s}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const REFRESH_MS = 20000;

export function PlanBoard({ user }: { user: string }) {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [meta, setMeta] = useState<Meta>({ goLive: "" });
  const [error, setError] = useState("");
  const [form, setForm] = useState<Partial<Task> | null>(null);
  const [weekly, setWeekly] = useState(false);
  const [owner, setOwner] = useState("");
  const [query, setQuery] = useState("");
  const [hideDone, setHideDone] = useState(false);
  const [undo, setUndo] = useState<Task | null>(null);
  // Counts changes in progress, so a background refresh can't put an old value back.
  const writes = useRef({ pending: 0, seq: 0 });

  const call = useCallback(
    async (path: string, method = "GET", body?: unknown) => {
      let res: Response;
      try {
        res = await fetch(`/api/plan/${path}`, {
          method,
          headers: body === undefined ? undefined : { "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch {
        throw new Error("You seem to be offline. That change was not saved.");
      }
      if (res.status === 401) router.refresh();
      const data = await res.json().catch(() => ({ error: "Something went wrong. Try again." }));
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    [router],
  );

  const load = useCallback(async () => {
    const seq = writes.current.seq;
    try {
      const data = await call("tasks");
      if (writes.current.pending || writes.current.seq !== seq) return;
      setTasks(data.tasks);
      setMeta(data.meta);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [call]);

  useEffect(() => {
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    window.addEventListener("focus", load);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [load]);

  /** Shows the change at once, saves it, then reloads. On failure the reload restores the saved version. */
  async function change(apply: ((list: Task[]) => Task[]) | null, save: () => Promise<unknown>) {
    writes.current.pending++;
    writes.current.seq++;
    if (apply) setTasks((list) => list && apply(list));
    let problem = "";
    try {
      await save();
    } catch (e) {
      problem = (e as Error).message;
    }
    writes.current.pending--;
    await load();
    if (problem) setError(problem);
    return !problem;
  }

  const setStatus = (task: Task, status: Status) =>
    change(
      (list) =>
        list.map((t) =>
          t.id === task.id
            ? {
                ...t,
                status,
                completedAt: status === "done" ? new Date().toISOString() : null,
                completedBy: status === "done" ? user : "",
              }
            : t,
        ),
      () => call(`tasks/${task.id}`, "PATCH", { status }),
    );

  async function remove(task: Task) {
    setForm(null);
    const removed = await change(
      (list) => list.filter((t) => t.id !== task.id),
      () => call(`tasks/${task.id}`, "DELETE"),
    );
    if (removed) setUndo(task);
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      return setError("That file is not a task list.");
    }
    await change(null, () => call("import", "POST", data));
  }

  const groups = useMemo(() => {
    const list = tasks ?? [];
    const extra = Array.from(new Set(list.map((t) => t.section))).filter((s) => !SECTIONS.includes(s)).sort();
    return [...SECTIONS, ...extra].map((name) => ({
      name,
      all: list
        .filter((t) => t.section === name)
        .sort(
          (a, b) =>
            Number(a.status === "done") - Number(b.status === "done") ||
            (a.due || "9999").localeCompare(b.due || "9999") ||
            a.createdAt.localeCompare(b.createdAt) ||
            a.title.localeCompare(b.title),
        ),
    }));
  }, [tasks]);

  const owners = Array.from(new Set((tasks ?? []).map((t) => t.owner).filter(Boolean))).sort();
  const filtering = Boolean(owner || query.trim() || hideDone);
  const matches = (t: Task) =>
    (!owner || t.owner === owner) &&
    !(hideDone && t.status === "done") &&
    `${t.title} ${t.notes} ${t.section}`.toLowerCase().includes(query.trim().toLowerCase());

  const total = tasks?.length ?? 0;
  const done = tasks?.filter((t) => t.status === "done").length ?? 0;
  const late = tasks?.filter((t) => t.status !== "done" && t.due && t.due < today()).length ?? 0;
  const days = meta.goLive ? Math.round((Date.parse(meta.goLive) - Date.parse(today())) / 864e5) : null;

  return (
    <>
      <header className="bg-navy-900 text-white">
        <div className="mx-auto max-w-5xl px-5 py-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-3xl font-semibold sm:text-4xl">Go-live plan</h1>
            <button
              className="min-h-11 text-sm text-white/80 underline underline-offset-4"
              onClick={() => call("logout", "POST", {}).then(() => router.refresh(), (e) => setError(e.message))}
            >
              Sign out {user}
            </button>
          </div>
          <div className="mt-6 flex flex-wrap items-end gap-x-12 gap-y-5">
            <p>
              <span className="block font-heading text-5xl font-semibold tabular-nums">
                {days === null ? "–" : Math.max(days, 0)}
              </span>
              <span className="text-white/80">days to go-live</span>
            </p>
            <p>
              <span className="block font-heading text-5xl font-semibold tabular-nums">
                {done}
                <span className="text-2xl text-white/70"> of {total}</span>
              </span>
              <span className="text-white/80">tasks done{late ? `, ${late} overdue` : ""}</span>
            </p>
            <label className="text-sm text-white/80">
              Go-live date
              <input
                type="date"
                value={meta.goLive}
                onChange={(e) => {
                  const goLive = e.target.value;
                  setMeta({ goLive });
                  change(null, () => call("meta", "PUT", { goLive }));
                }}
                className={field}
              />
            </label>
          </div>
          <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/15">
            <div className="h-full bg-teal-400" style={{ width: `${total ? (100 * done) / total : 0}%` }} />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-5 py-8">
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setForm({ section: "Development" })}>Add task</Button>
          <Button variant="secondary" onClick={() => setWeekly(true)}>
            Preview weekly email
          </Button>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label="Search tasks"
            placeholder="Search tasks"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={clsx(field, "!mt-0 flex-1 basis-52")}
          />
          <select
            aria-label="Owner"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            className={clsx(field, "!mt-0 !w-auto")}
          >
            <option value="">Everyone</option>
            {owners.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={hideDone}
              onChange={(e) => setHideDone(e.target.checked)}
              className="h-5 w-5 accent-teal-700"
            />
            Hide done
          </label>
        </div>

        <div role="alert">{error && <p className="mt-5 rounded-lg bg-red-50 p-4 text-red-800">{error}</p>}</div>
        {undo && (
          <p role="status" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-navy-50 p-4">
            Deleted: {undo.title}
            <button
              className="min-h-11 font-semibold text-teal-800 underline"
              onClick={() => {
                const task = undo;
                setUndo(null);
                change(null, () => call("tasks", "POST", task));
              }}
            >
              Undo
            </button>
          </p>
        )}

        {tasks === null && !error && <p className="py-16 text-slate-600">Loading the plan…</p>}
        {tasks?.length === 0 && (
          <div className="mt-8 rounded-xl border border-navy-200 bg-white p-6">
            <h2 className="text-xl font-semibold">The plan is empty</h2>
            <p className="mt-2 text-slate-600">Load the starting task file, or add your first task above.</p>
            <label className="mt-4 inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-teal-700 px-5 font-heading text-sm font-semibold text-white focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-teal-600">
              Load task file
              <input type="file" accept="application/json,.json" onChange={importFile} className="sr-only" />
            </label>
          </div>
        )}

        {total > 0 &&
          groups.map(({ name, all }) => {
            const rows = all.filter(matches);
            if (filtering && !rows.length) return null;
            return (
              <section key={name} className="mt-10">
                <div className="flex items-baseline justify-between gap-4 border-b-2 border-navy-900 pb-2">
                  <h2 className="text-2xl font-semibold">{name}</h2>
                  <span className="whitespace-nowrap text-sm text-slate-600">
                    {all.filter((t) => t.status === "done").length} of {all.length} done
                  </span>
                </div>
                {all.length === 0 && (
                  <p className="py-4 text-slate-600">
                    {name === "Development" ? "Edward will add these tasks." : "No tasks yet."}
                  </p>
                )}
                <ul>
                  {rows.map((t) => {
                    const isDone = t.status === "done";
                    const isLate = !isDone && t.due !== "" && t.due < today();
                    return (
                      <li key={t.id} className="flex gap-3 border-b border-navy-100 py-4">
                        <input
                          type="checkbox"
                          aria-label={`Done: ${t.title}`}
                          checked={isDone}
                          onChange={(e) => setStatus(t, e.target.checked ? "done" : "todo")}
                          className="mt-0.5 h-6 w-6 flex-none accent-teal-700"
                        />
                        <div className="min-w-0 flex-1">
                          <p className={clsx("break-words font-medium", isDone && "text-slate-500 line-through")}>
                            {t.title}
                          </p>
                          {!isDone && t.notes && (
                            <p className="mt-1 whitespace-pre-line break-words text-[15px] text-slate-600">{t.notes}</p>
                          )}
                          <p className="mt-1.5 flex flex-wrap gap-x-4 text-sm text-slate-600">
                            <span>{t.owner || "No owner"}</span>
                            {isDone && t.completedAt ? (
                              <span>
                                Done {nice(new Date(t.completedAt).toLocaleDateString("en-CA"))}
                                {t.completedBy && ` by ${t.completedBy}`}
                              </span>
                            ) : (
                              t.due && (
                                <span className={clsx(isLate && "font-semibold text-red-700")}>
                                  {isLate ? "Overdue" : "Due"} {nice(t.due)}
                                </span>
                              )
                            )}
                            {t.status === "doing" && <span className="font-semibold text-teal-800">In progress</span>}
                          </p>
                        </div>
                        <button
                          onClick={() => setForm(t)}
                          aria-label={`Edit: ${t.title}`}
                          className="h-11 flex-none px-2 text-sm font-semibold text-teal-800 underline underline-offset-4"
                        >
                          Edit
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <button
                  onClick={() => setForm({ section: name })}
                  className="mt-2 min-h-11 text-sm font-semibold text-teal-800"
                >
                  + Add to {name}
                </button>
              </section>
            );
          })}
      </div>

      {form && (
        <TaskForm
          task={form}
          sections={groups.map((g) => g.name)}
          onClose={() => setForm(null)}
          onDelete={remove}
          onSave={async (values) => {
            const saved = await change(null, () =>
              form.id ? call(`tasks/${form.id}`, "PATCH", values) : call("tasks", "POST", values),
            );
            if (saved) setForm(null);
            return saved;
          }}
        />
      )}
      {weekly && <WeeklyPreview load={() => call("weekly")} onClose={() => setWeekly(false)} />}
    </>
  );
}
