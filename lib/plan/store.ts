import type { Meta, Task } from "./types";

// Plan data lives in Redis, never in this repository.
// The Vercel Marketplace (Upstash) integration sets KV_REST_API_URL and KV_REST_API_TOKEN.
const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
const TASKS = "plan:tasks";
const META = "plan:meta";

// Local development only: lets the page run without a database.
const useMemory = !url && process.env.NODE_ENV !== "production";
const g = globalThis as unknown as { planMemory?: { tasks: Map<string, string>; keys: Map<string, string> } };
const memory = (g.planMemory ??= { tasks: new Map(), keys: new Map() });

export const storeReady = () => useMemory || Boolean(url && token);

export function signingSecret(): string {
  if (token) return token;
  if (useMemory) return "local-development-only";
  throw new Error("Plan database is not connected.");
}

async function redis<T>(...command: (string | number)[]): Promise<T> {
  if (!url || !token) throw new Error("Plan database is not connected.");
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  const body = (await res.json()) as { result?: T; error?: string };
  if (!res.ok || body.error) throw new Error(`Plan database error: ${body.error ?? res.status}`);
  return body.result as T;
}

export async function listTasks(): Promise<Task[]> {
  const rows = useMemory ? Array.from(memory.tasks.values()) : await redis<string[]>("HVALS", TASKS);
  return rows.map((r) => JSON.parse(r) as Task);
}

export async function getTask(id: string): Promise<Task | null> {
  const row = useMemory ? memory.tasks.get(id) : await redis<string | null>("HGET", TASKS, id);
  return row ? (JSON.parse(row) as Task) : null;
}

export async function saveTasks(tasks: Task[]): Promise<void> {
  if (!tasks.length) return;
  if (useMemory) return tasks.forEach((t) => memory.tasks.set(t.id, JSON.stringify(t)));
  await redis("HSET", TASKS, ...tasks.flatMap((t) => [t.id, JSON.stringify(t)]));
}

export async function deleteTask(id: string): Promise<void> {
  if (useMemory) memory.tasks.delete(id);
  else await redis("HDEL", TASKS, id);
}

export async function getMeta(): Promise<Meta> {
  const row = useMemory ? memory.keys.get(META) : await redis<string | null>("GET", META);
  return row ? (JSON.parse(row) as Meta) : { goLive: "" };
}

export async function saveMeta(meta: Meta): Promise<void> {
  if (useMemory) memory.keys.set(META, JSON.stringify(meta));
  else await redis("SET", META, JSON.stringify(meta));
}

/** Counts attempts under a key that expires, for limiting password guesses. */
export async function countAttempt(key: string, seconds: number): Promise<number> {
  if (useMemory) {
    const n = Number(memory.keys.get(key) ?? 0) + 1;
    memory.keys.set(key, String(n));
    return n;
  }
  // SET NX first, so the expiry is always in place before counting.
  await redis("SET", key, 0, "EX", seconds, "NX");
  return redis<number>("INCR", key);
}

/** True the first time a key is claimed. Stops a repeated cron call sending the email twice. */
export async function claimOnce(key: string, seconds: number): Promise<boolean> {
  if (useMemory) {
    if (memory.keys.has(key)) return false;
    memory.keys.set(key, "1");
    return true;
  }
  return (await redis<string | null>("SET", key, 1, "EX", seconds, "NX")) === "OK";
}

export async function release(key: string): Promise<void> {
  if (useMemory) memory.keys.delete(key);
  else await redis("DEL", key);
}
