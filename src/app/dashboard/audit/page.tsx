import { AuditTrail } from "@/components/audit/AuditTrail";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { Suspense } from "react";
import { AuditTableSkeleton } from "@/components/ui/Skeleton";

export const dynamic = "force-dynamic";

export default function AuditPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<AuditTableSkeleton rows={6} />}>
        <AuditTrail />
      </Suspense>
    </ProtectedRoute>
  );
}
