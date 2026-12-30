import { Suspense } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { PriceListsTable } from "@/components/admin/price-lists-table";

export default function AdminPriceListsPage() {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Listas de Precio</h1>
            <p className="text-muted-foreground">Gestiona listas de precios por volumen, promocionales y personalizadas</p>
          </div>
        </div>

        <Suspense fallback={<PriceListsTableSkeleton />}>
          <PriceListsTable />
        </Suspense>
      </div>
    </AdminLayout>
  );
}

function PriceListsTableSkeleton() {
  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="h-4 bg-muted rounded w-1/4 mb-6" />
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="h-10 w-10 bg-muted rounded" />
            <div className="flex-1 space-y-2">
              <div className="h-4 bg-muted rounded w-3/4" />
              <div className="h-3 bg-muted rounded w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}