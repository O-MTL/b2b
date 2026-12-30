import { AdminLayout } from "@/components/layout/admin-layout";
import { ProductForm } from "@/components/admin/product-form";

export default function NewAdminProductPage() {
  return (
    <AdminLayout>
      <ProductForm />
    </AdminLayout>
  );
}
