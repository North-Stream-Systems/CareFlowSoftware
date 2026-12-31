import { siteConfig } from "@/lib/site";
import { SECTIONS, type Meta, type Task } from "./types";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ymd = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const nice = (s: string) =>
  new Date(`${s}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

const order = (t: Task) => (SECTIONS.indexOf(t.section) + 1 || 99);
const bySection = (a: Task, b: Task) => order(a) - order(b) || a.section.localeCompare(b.section);

export function buildWeekly(tasks: Task[], meta: Meta, now = new Date()) {
  const today = ymd(now);
  const weekAgo = new Date(now.getTime() - 7 * 864e5);
  const nextWeek = ymd(new Date(now.getTime() + 7 * 864e5));
  const open = tasks.filter((t) => t.status !== "done");
  const done = tasks.filter((t) => t.completedAt && new Date(t.completedAt) > weekAgo).sort(bySection);
  const late = open.filter((t) => t.due && t.due < today).sort((a, b) => a.due.localeCompare(b.due));
  const next = open.filter((t) => t.due >= today && t.due <= nextWeek).sort((a, b) => a.due.localeCompare(b.due));

  const total = tasks.length;
  const finished = total - open.length;
  const days = meta.goLive ? Math.round((Date.parse(meta.goLive) - Date.parse(today)) / 864e5) : null;
  const countdown = days === null ? "" : days > 0 ? ` ${days} days to go-live.` : days === 0 ? " Go-live is today." : "";
  const summary = `${finished} of ${total} tasks are done.${countdown}`;

  const doneLine = (t: Task) => `${t.title} (${t.section}${t.completedBy ? `, ${t.completedBy}` : ""})`;
  const dueLine = (t: Task) => `${t.title} (${t.owner || "no owner"}, due ${nice(t.due)})`;
  const blocks: [string, string[], string][] = [
    ["Completed this week", done.map(doneLine), "Nothing was marked done this week."],
    ["Overdue", late.map(dueLine), ""],
    ["Due in the next 7 days", next.map(dueLine), "Nothing is due."],
  ];
  const shown = blocks.filter(([, lines, empty]) => lines.length || empty);
  const link = `https://careflowsoftware.com/plan`;
  const subject = `${siteConfig.name} go-live plan: ${done.length} ${done.length === 1 ? "task" : "tasks"} completed this week`;

  const text = [
    summary,
    ...shown.map(([h, lines, empty]) => `${h}\n${lines.length ? lines.map((l) => `- ${l}`).join("\n") : empty}`),
    `Open the plan: ${link}`,
  ].join("\n\n");

  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#0D1F3C;max-width:600px"><p>${esc(summary)}</p>${shown
    .map(
      ([h, lines, empty]) =>
        `<h2 style="font-size:18px;margin:24px 0 8px">${h}</h2>${
          lines.length
            ? `<ul style="margin:0;padding-left:20px">${lines.map((l) => `<li style="margin:4px 0">${esc(l)}</li>`).join("")}</ul>`
            : `<p style="margin:0">${empty}</p>`
        }`,
    )
    .join("")}<p style="margin-top:24px"><a href="${link}" style="color:#0f766e">Open the plan</a></p></div>`;

  return { subject, text, html };
}

export const emailReady = () =>
  Boolean(process.env.RESEND_API_KEY && process.env.PLAN_EMAIL_FROM && process.env.PLAN_EMAIL_TO);

/** Recipients come only from PLAN_EMAIL_TO, never from a request. */
export async function sendEmail(mail: { subject: string; text: string; html: string }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.PLAN_EMAIL_FROM,
      to: (process.env.PLAN_EMAIL_TO ?? "").split(",").map((s) => s.trim()).filter(Boolean),
      ...mail,
    }),
  });
  if (!res.ok) throw new Error(`Email was not sent: ${res.status} ${await res.text()}`);
}
