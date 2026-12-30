import { AdminLayout } from "@/components/layout/admin-layout";
import { CategoriesManager } from "@/components/admin/categories-manager";

export default function AdminCategoriesPage() {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Categorías</h1>
          <p className="text-muted-foreground">Organiza los productos visibles en el catálogo B2B</p>
        </div>
        <CategoriesManager />
      </div>
    </AdminLayout>
  );
}
