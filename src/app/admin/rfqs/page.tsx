import { Suspense } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { RFQsTable } from "@/components/admin/rfqs-table";

export default function AdminRFQsPage() {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Solicitudes de Presupuesto (RFQ)</h1>
            <p className="text-muted-foreground">Gestiona las cotizaciones solicitadas por clientes</p>
          </div>
        </div>

        <Suspense fallback={<RFQsTableSkeleton />}>
          <RFQsTable />
        </Suspense>
      </div>
    </AdminLayout>
  );
}

function RFQsTableSkeleton() {
  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="h-4 bg-muted rounded w-1/4 mb-6" />
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="h-10 w-10 bg-muted rounded" />
            <div className="flex-1 space-y-2">
              <div className="h-4 bg-muted rounded w-3/4" />
              <div className="h-3 bg-muted rounded w-1/2" />
            </div>
            <div className="h-4 bg-muted rounded w-20" />
            <div className="h-4 bg-muted rounded w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}