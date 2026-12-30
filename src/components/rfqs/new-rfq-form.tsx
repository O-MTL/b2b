"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import type { Product } from "@/lib/types";

type BuyerCompany = { id: string; name: string; trade_name?: string } | null;
type BuyerUser = { id: string; email: string };

export function NewRFQForm() {
  const router = useRouter();
  const [user, setUser] = useState<BuyerUser | null>(null);
  const [company, setCompany] = useState<BuyerCompany>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState("");
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [targetPrice, setTargetPrice] = useState("");
  const [priority, setPriority] = useState("normal");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadForm = useCallback(async () => {
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user: authUser },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authUser) {
        const destination = `${window.location.pathname}${window.location.search}`;
        router.replace(`/auth/login?redirect=${encodeURIComponent(destination)}`);
        return;
      }

      setUser({ id: authUser.id, email: authUser.email || "" });
      const { data: companyUser, error: companyError } = await supabase
        .from("company_users")
        .select("company_id")
        .eq("user_id", authUser.id)
        .eq("active", true)
        .in("role", ["buyer", "admin", "manager"])
        .limit(1)
        .maybeSingle();
      if (companyError) throw companyError;
      if (companyUser) {
        const { data: companyData, error: companyDataError } = await supabase
          .from("companies")
          .select("id, name, trade_name")
          .eq("id", companyUser.company_id)
          .single();
        if (companyDataError) throw companyDataError;
        if (companyData) {
          setCompany({
            id: companyData.id,
            name: companyData.name,
            trade_name: companyData.trade_name || undefined,
          });
        }
      }

      const { data, error: productsError } = await supabase
        .from("products")
        .select("*, category:categories(*), variants:product_variants(*)")
        .eq("is_active", true)
        .eq("visibility", "public")
        .order("name");
      if (productsError) throw productsError;
      const availableProducts = (data || []) as Product[];
      setProducts(availableProducts);

      const searchParams = new URLSearchParams(window.location.search);
      const preselected = searchParams.get("productId");
      const initialProduct = availableProducts.find((product) => product.id === preselected) || availableProducts[0];
      if (initialProduct) {
        setProductId(initialProduct.id);
        const requestedQuantity = Number(searchParams.get("quantity"));
        setQuantity(String(Number.isInteger(requestedQuantity) && requestedQuantity > 0
          ? requestedQuantity
          : Math.max(initialProduct.moq || 1, 1)));
        const requestedVariant = searchParams.get("variantId");
        if (initialProduct.variants?.some((variant) => variant.id === requestedVariant && variant.is_active)) {
          setVariantId(requestedVariant || "");
        }
      }
    } catch (loadError) {
      console.error("Error loading RFQ form:", loadError);
      setError("No se pudieron cargar los datos para crear la solicitud.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void Promise.resolve().then(loadForm);
  }, [loadForm]);

  const selectedProduct = products.find((product) => product.id === productId);

  const handleProductChange = (nextId: string) => {
    setProductId(nextId);
    setVariantId("");
    const product = products.find((item) => item.id === nextId);
    if (product) setQuantity(String(Math.max(product.moq || 1, 1)));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || !company) {
      setError("Tu usuario necesita pertenecer a una empresa para crear una RFQ.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/rfqs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_id: company.id,
          priority,
          notes,
          items: [{
            product_id: productId,
            variant_id: variantId || undefined,
            quantity: Number(quantity),
            target_price: targetPrice || undefined,
          }],
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo crear la solicitud");
      router.push("/rfqs");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "No se pudo crear la solicitud");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Card><CardContent className="py-12 text-center">Cargando formulario…</CardContent></Card>;

  return (
    <Card>
      <CardHeader><CardTitle>Nueva solicitud de cotización</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          {!company && <p className="text-sm text-amber-700">Tu cuenta debe estar asociada a una empresa activa para crear una solicitud.</p>}

          <div className="space-y-2">
            <Label htmlFor="rfq-product">Producto</Label>
            <select id="rfq-product" required value={productId} onChange={(event) => handleProductChange(event.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" disabled={!products.length}>
              {products.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.sku}</option>)}
            </select>
            {!products.length && <p className="text-xs text-muted-foreground">No hay productos públicos activos para cotizar.</p>}
          </div>

          {selectedProduct?.has_variants && selectedProduct.variants?.length ? (
            <div className="space-y-2">
              <Label htmlFor="rfq-variant">Variante</Label>
              <select id="rfq-variant" value={variantId} onChange={(event) => setVariantId(event.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Producto base</option>
                {selectedProduct.variants.filter((variant) => variant.is_active).map((variant) => (
                  <option key={variant.id} value={variant.id}>{variant.name} · {variant.sku}</option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="rfq-quantity">Cantidad solicitada</Label>
              <Input id="rfq-quantity" type="number" min={selectedProduct?.moq || 1} step="1" required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
              {selectedProduct && <p className="text-xs text-muted-foreground">Mínimo: {selectedProduct.moq} {selectedProduct.moq_unit}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="rfq-target-price">Precio objetivo (opcional)</Label>
              <Input id="rfq-target-price" type="number" min="0" step="0.01" value={targetPrice} onChange={(event) => setTargetPrice(event.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="rfq-priority">Prioridad</Label>
            <select id="rfq-priority" value={priority} onChange={(event) => setPriority(event.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="low">Baja</option>
              <option value="normal">Normal</option>
              <option value="high">Alta</option>
              <option value="urgent">Urgente</option>
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="rfq-notes">Detalles de la solicitud</Label>
            <textarea id="rfq-notes" value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-28 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Indica cantidades, requisitos o fechas deseadas." />
          </div>

          <div className="flex gap-3">
            <Button type="submit" disabled={saving || !company || !productId}>{saving ? "Enviando…" : "Enviar solicitud"}</Button>
            <Button asChild type="button" variant="outline"><Link href="/rfqs">Cancelar</Link></Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
