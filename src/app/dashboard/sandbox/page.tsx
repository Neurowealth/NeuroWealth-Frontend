import { redirect } from "next/navigation";
import SandboxClientPage from "./SandboxClientPage";

import { isDashboardSandboxEnabled } from "@/lib/dashboard-sandbox";

export const dynamic = "force-dynamic";

export default function SandboxPage() {
  // `dashboard/sandbox/layout.tsx` now gates this whole subtree. Keep the
  // page-level check as defence in depth (and so this route stays protected if
  // it is ever moved out from under that layout), reading the same helper.
  if (!isDashboardSandboxEnabled()) {
    redirect("/dashboard");
  }

  return <SandboxClientPage />;
}
