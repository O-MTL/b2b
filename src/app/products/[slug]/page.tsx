"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Header } from "@/components/layout/header";
import { ProductDetailClient } from "@/components/products/product-detail-client";
import { useParams, useRouter } from "next/navigation";
import type { Product as CatalogProduct } from "@/lib/types";

type PageCompany = { id: string; name: string; trade_name?: string; currency?: string };
type ProductUser = {
  id: string;
  email: string;
  user_metadata?: { full_name?: string; avatar_url?: string };
};

function ProductPageContent() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { slug } = params;
  
  const [product, setProduct] = useState<CatalogProduct | null>(null);
  const [user, setUser] = useState<ProductUser | null>(null);
  const [company, setCompany] = useState<PageCompany | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const fetchProductData = useCallback(async () => {
    try {
      const supabase = createClient();

      // Fetch product
      const { data: productData, error: productError } = await supabase
        .from("products")
        .select("*, category:categories(*), variants:product_variants(*)")
        .eq("slug", slug)
        .eq("is_active", true)
        .single();

      if (productError || !productData) {
        setNotFound(true);
        return;
      }

      // Fetch user
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      const user = authUser
        ? {
            id: authUser.id,
            email: authUser.email || "",
            user_metadata: {
              full_name: typeof authUser.user_metadata.full_name === "string" ? authUser.user_metadata.full_name : undefined,
              avatar_url: typeof authUser.user_metadata.avatar_url === "string" ? authUser.user_metadata.avatar_url : undefined,
            },
          }
        : null;
      setUser(user);

      let effectivePrice = productData.base_price;
      let activeCompany: PageCompany | null = null;

      if (user) {
        const { data: companyUser } = await supabase
          .from("company_users")
          .select("company_id, role")
          .eq("user_id", user.id)
          .eq("active", true)
          .limit(1)
          .maybeSingle();
        if (companyUser) {
          setRole(companyUser.role || "buyer");
          const { data: companyData, error: companyError } = await supabase
            .from("companies")
            .select("id, name, trade_name, currency")
            .eq("id", companyUser.company_id)
            .single();
          if (companyError) throw companyError;
          activeCompany = companyData;
          setCompany(companyData);
        }

        if (activeCompany) {
          const { data: price } = await supabase.rpc("get_effective_price", {
            p_company_id: activeCompany.id,
            p_product_id: productData.id,
            p_variant_id: null,
            p_quantity: 1,
          });
          effectivePrice = price || productData.base_price;
        }
      }

      const categoryData = Array.isArray(productData.category)
        ? productData.category[0]
        : productData.category;
      const normalizedProduct = {
        ...productData,
        description: productData.description ?? undefined,
        short_description: productData.short_description ?? undefined,
        category: categoryData || undefined,
        variants: Array.isArray(productData.variants) ? productData.variants : [],
      } as unknown as CatalogProduct;
      setProduct({ ...normalizedProduct, effective_price: effectivePrice });
    } catch (error) {
      console.error("Error fetching product data:", error);
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void Promise.resolve().then(fetchProductData);
  }, [fetchProductData]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse flex items-center justify-center gap-2">
          <div className="h-8 w-8 bg-muted rounded" />
          <div className="h-8 w-12 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Producto no encontrado</h1>
          <p className="text-muted-foreground mb-4">El producto que buscas no existe o no está disponible.</p>
          <button 
            onClick={() => router.push("/catalog")}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
          >
            Volver al catálogo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header user={user} company={company} role={role} />
      <main className="flex-1">
        <ProductDetailClient
          product={product}
          company={company}
          user={user}
        />
      </main>
    </div>
  );
}

export default function ProductPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-sm text-muted-foreground">Cargando producto...</p>
        </div>
      }
    >
      <ProductPageContent />
    </Suspense>
  );
}