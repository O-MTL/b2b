import { Suspense } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { SettingsForm } from "@/components/admin/settings-form";

export default function AdminSettingsPage() {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Configuración</h1>
          <p className="text-muted-foreground">Configura tu plataforma B2B</p>
        </div>

        <Suspense fallback={<SettingsFormSkeleton />}>
          <SettingsForm />
        </Suspense>
      </div>
    </AdminLayout>
  );
}

function SettingsFormSkeleton() {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-card p-6">
        <div className="h-4 bg-muted rounded w-1/4 mb-6" />
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="h-4 bg-muted rounded w-1/4" />
              <div className="h-10 bg-muted rounded w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}