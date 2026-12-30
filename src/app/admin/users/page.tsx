import { Suspense } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { UsersTable } from "@/components/admin/users-table";

export default function AdminUsersPage() {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Usuarios</h1>
            <p className="text-muted-foreground">Gestiona usuarios y sus roles en empresas</p>
          </div>
        </div>

        <Suspense fallback={<UsersTableSkeleton />}>
          <UsersTable />
        </Suspense>
      </div>
    </AdminLayout>
  );
}

function UsersTableSkeleton() {
  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="h-4 bg-muted rounded w-1/4 mb-6" />
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="h-10 w-10 bg-muted rounded-full" />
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