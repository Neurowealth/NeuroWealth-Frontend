import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { isDashboardSandboxEnabled } from "@/lib/dashboard-sandbox";

/**
 * Gates the whole `/dashboard/sandbox/*` subtree.
 *
 * The check used to live only on `sandbox/page.tsx`, which does not apply to
 * child routes (Next.js has no `/dashboard/sandbox/layout.tsx` before this
 * file). That left `/dashboard/sandbox/ui-demo` reachable in production by any
 * authenticated user who guessed the URL. Applying it here covers `ui-demo`
 * and any future child route without each page repeating the gate.
 */
export default function SandboxLayout({ children }: { children: ReactNode }) {
  if (!isDashboardSandboxEnabled()) {
    redirect("/dashboard");
  }

  return <>{children}</>;
}
