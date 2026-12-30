import { Suspense } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { CustomPricesTable } from "@/components/admin/custom-prices-table";

export default function AdminCustomPricesPage() {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Precios Personalizados</h1>
            <p className="text-muted-foreground">Precios negociados específicamente por empresa y producto</p>
          </div>
        </div>

        <Suspense fallback={<CustomPricesTableSkeleton />}>
          <CustomPricesTable />
        </Suspense>
      </div>
    </AdminLayout>
  );
}

function CustomPricesTableSkeleton() {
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
          </div>
        ))}
      </div>
    </div>
  );
}