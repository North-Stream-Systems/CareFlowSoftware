"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { PEOPLE } from "@/lib/plan/types";
import { field } from "./styles";

export function PlanLogin() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/plan/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) return router.refresh();
      setError((await res.json()).error);
    } catch {
      setError("You seem to be offline. Try again.");
    }
    setBusy(false);
  }

  return (
    <div className="grid min-h-screen place-items-center bg-navy-900 px-5">
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl bg-white p-7">
        <h1 className="text-2xl font-semibold">Go-live plan</h1>
        <label className="mt-6 block text-sm font-medium" htmlFor="name">
          Account
        </label>
        <select id="name" name="name" autoComplete="username" className={field}>
          {PEOPLE.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <label className="mt-4 block text-sm font-medium" htmlFor="password">
          Password
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={field} />
        <p role="alert" className="mt-3 min-h-6 text-sm text-red-700">
          {error}
        </p>
        <Button type="submit" disabled={busy} className="mt-1 w-full">
          Sign in
        </Button>
      </form>
    </div>
  );
}
