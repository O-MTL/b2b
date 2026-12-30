"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { AdminLayout } from "@/components/layout/admin-layout";
import { ProductForm } from "@/components/admin/product-form";

function EditAdminProductContent() {
  const params = useParams<{ id: string }>();

  return (
    <AdminLayout>
      <ProductForm productId={params.id} />
    </AdminLayout>
  );
}

export default function EditAdminProductPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-sm text-muted-foreground">Cargando producto...</p>
        </div>
      }
    >
      <EditAdminProductContent />
    </Suspense>
  );
}
