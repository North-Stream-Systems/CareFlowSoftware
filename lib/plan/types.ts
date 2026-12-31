export type Status = "todo" | "doing" | "done";

export type Task = {
  id: string;
  section: string;
  title: string;
  notes: string;
  owner: string;
  /** YYYY-MM-DD, or "" when no date is set. */
  due: string;
  status: Status;
  createdAt: string;
  completedAt: string | null;
  completedBy: string;
};

export type Meta = { goLive: string };

/** Shown in this order, even when empty. Any other heading is added after these. */
export const SECTIONS = [
  "Development",
  "Legal",
  "Finance",
  "Data protection",
  "Security",
  "Clinical safety",
  "Insurance",
  "TLC pilot",
  "Support and training",
  "Sales and marketing",
];

export const PEOPLE = ["Cameron", "Edward"];
export const OWNERS = ["Cameron", "Edward", "Both", "Solicitor", "Accountant"];

const isDate = (v: string) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)));
export const isGoLive = isDate;

const LIMITS = { section: 60, title: 200, notes: 2000, owner: 60 } as const;

/** Picks the editable fields out of untrusted input. Returns null if anything is the wrong shape. */
export function cleanFields(input: unknown): Partial<Task> | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return null;
  const v = input as Record<string, unknown>;
  const out: Partial<Task> = {};
  for (const key of ["section", "title", "notes", "owner"] as const) {
    if (v[key] === undefined) continue;
    if (typeof v[key] !== "string") return null;
    const text = (v[key] as string).trim();
    if (text.length > LIMITS[key]) return null;
    if ((key === "section" || key === "title") && !text) return null;
    out[key] = text;
  }
  if (v.due !== undefined) {
    if (typeof v.due !== "string" || !isDate(v.due)) return null;
    out.due = v.due;
  }
  if (v.status !== undefined) {
    if (v.status !== "todo" && v.status !== "doing" && v.status !== "done") return null;
    out.status = v.status;
  }
  return out;
}

export function newTask(fields: Partial<Task>, by: string): Task {
  const now = new Date().toISOString();
  const status = fields.status ?? "todo";
  return {
    id: crypto.randomUUID(),
    section: fields.section ?? "",
    title: fields.title ?? "",
    notes: fields.notes ?? "",
    owner: fields.owner ?? "",
    due: fields.due ?? "",
    status,
    createdAt: now,
    completedAt: status === "done" ? now : null,
    completedBy: status === "done" ? by : "",
  };
}
