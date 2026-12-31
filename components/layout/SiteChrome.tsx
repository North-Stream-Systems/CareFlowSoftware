"use client";

import { usePathname } from "next/navigation";

/** Hides the marketing header and footer on the private plan page. */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  return usePathname()?.startsWith("/plan") ? null : <>{children}</>;
}
