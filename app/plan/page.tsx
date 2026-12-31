import type { Metadata } from "next";
import { PlanBoard } from "@/components/plan/PlanBoard";
import { PlanLogin } from "@/components/plan/PlanLogin";
import { authReady, currentUser } from "@/lib/plan/auth";
import { storeReady } from "@/lib/plan/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Go-live plan",
  description: "Private page.",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  alternates: { canonical: "/plan" },
  openGraph: { title: "Private page", description: "" },
  twitter: { title: "Private page", description: "" },
};

export default function PlanPage() {
  if (!authReady() || !storeReady()) {
    return (
      <div className="mx-auto max-w-md px-5 py-24">
        <h1 className="text-3xl font-semibold">This page isn&apos;t set up yet</h1>
        <p className="mt-3 text-slate-600">The README explains the settings it needs in Vercel.</p>
      </div>
    );
  }
  const user = currentUser();
  return user ? <PlanBoard user={user} /> : <PlanLogin />;
}
