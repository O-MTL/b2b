"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProductImageUploader } from "@/components/admin/product-image-uploader";
import { toast } from "@/hooks/use-toast";
import type { Category, Product, ProductImage } from "@/lib/types";

interface ProductFormProps {
  productId?: string;
}

interface ProductFormValues {
  name: string;
  sku: string;
  short_description: string;
  description: string;
  category_id: string;
  base_price: string;
  cost_price: string;
  stock_quantity: string;
  low_stock_threshold: string;
  moq: string;
  moq_unit: string;
  visibility: "public" | "private" | "hidden";
  is_active: boolean;
  track_inventory: boolean;
  images: ProductImage[];
}

const initialValues: ProductFormValues = {
  name: "",
  sku: "",
  short_description: "",
  description: "",
  category_id: "",
  base_price: "0",
  cost_price: "0",
  stock_quantity: "0",
  low_stock_threshold: "5",
  moq: "1",
  moq_unit: "unidades",
  visibility: "public",
  is_active: true,
  track_inventory: true,
  images: [],
};

function toFormValues(product: Product): ProductFormValues {
  return {
    name: product.name,
    sku: product.sku,
    short_description: product.short_description || "",
    description: product.description || "",
    category_id: product.category_id || "",
    base_price: String(product.base_price),
    cost_price: String(product.cost_price || 0),
    stock_quantity: String(product.stock_quantity || 0),
    low_stock_threshold: String(product.low_stock_threshold || 0),
    moq: String(product.moq || 1),
    moq_unit: product.moq_unit || "unidades",
    visibility: product.visibility,
    is_active: product.is_active,
    track_inventory: product.track_inventory,
    images: Array.isArray(product.images) ? product.images : [],
  };
}

export function ProductForm({ productId }: ProductFormProps) {
  const router = useRouter();
  const [values, setValues] = useState<ProductFormValues>(initialValues);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(Boolean(productId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadForm = useCallback(async () => {
    setError(null);
    try {
      const categoriesResponse = await fetch("/api/admin/categories");
      const categoriesResult = await categoriesResponse.json();
      if (!categoriesResponse.ok) {
        throw new Error(categoriesResult.error || "No se pudieron cargar las categorías");
      }
      setCategories(categoriesResult.data || []);

      if (productId) {
        const productResponse = await fetch(`/api/admin/products/${productId}`);
        const productResult = await productResponse.json();
        if (!productResponse.ok) {
          throw new Error(productResult.error || "No se pudo cargar el producto");
        }
        setValues(toFormValues(productResult.data));
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el formulario");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void Promise.resolve().then(loadForm);
  }, [loadForm]);

  const updateValue = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const body = {
      name: values.name,
      sku: values.sku,
      short_description: values.short_description,
      description: values.description,
      category_id: values.category_id || null,
      base_price: Number(values.base_price),
      cost_price: Number(values.cost_price),
      stock_quantity: Number(values.stock_quantity),
      low_stock_threshold: Number(values.low_stock_threshold),
      moq: Number(values.moq),
      moq_unit: values.moq_unit,
      visibility: values.visibility,
      is_active: values.is_active,
      track_inventory: values.track_inventory,
      images: values.images.map((image, sort_order) => ({
        url: image.url,
        alt: image.alt || values.name,
        sort_order,
      })),
    };

    try {
      const response = await fetch(
        productId ? `/api/admin/products/${productId}` : "/api/admin/products",
        {
          method: productId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo guardar el producto");
      toast({
        title: productId ? "Producto actualizado" : "Producto creado",
        description: `${values.name} ya está disponible en el catálogo.`,
        variant: "success",
      });
      router.push("/admin/products");
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el producto");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">Cargando producto…</CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{productId ? "Editar producto" : "Nuevo producto"}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div
              className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive space-y-2"
              role="alert"
            >
              <p>{error}</p>
              {error.toLowerCase().includes("autorizado") && (
                <p className="text-xs text-muted-foreground">
                  Asegúrate de tener una empresa configurada con rol administrador en{" "}
                  <Link href="/account" className="underline font-medium text-primary">
                    Mi Cuenta
                  </Link>
                  .
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label>Imágenes del Producto</Label>
            <ProductImageUploader
              images={values.images}
              productName={values.name}
              onChange={(images) => updateValue("images", images)}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-name">Nombre</Label>
              <Input
                id="product-name"
                required
                value={values.name}
                onChange={(event) => updateValue("name", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-sku">SKU</Label>
              <Input
                id="product-sku"
                required
                value={values.sku}
                onChange={(event) => updateValue("sku", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-price">Precio base</Label>
              <Input
                id="product-price"
                type="number"
                min="0"
                step="0.01"
                required
                value={values.base_price}
                onChange={(event) => updateValue("base_price", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-cost">Costo</Label>
              <Input
                id="product-cost"
                type="number"
                min="0"
                step="0.01"
                value={values.cost_price}
                onChange={(event) => updateValue("cost_price", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-category">Categoría</Label>
              <select
                id="product-category"
                value={values.category_id}
                onChange={(event) => updateValue("category_id", event.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Sin categoría</option>
                {categories
                  .filter((category) => category.is_active)
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </select>
              {categories.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Crea categorías desde Admin → Categorías.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-visibility">Visibilidad</Label>
              <select
                id="product-visibility"
                value={values.visibility}
                onChange={(event) =>
                  updateValue("visibility", event.target.value as ProductFormValues["visibility"])
                }
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="public">Público</option>
                <option value="private">Privado (usuarios autenticados)</option>
                <option value="hidden">Oculto</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-stock">Stock</Label>
              <Input
                id="product-stock"
                type="number"
                min="0"
                step="1"
                value={values.stock_quantity}
                onChange={(event) => updateValue("stock_quantity", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-threshold">Aviso de stock bajo</Label>
              <Input
                id="product-threshold"
                type="number"
                min="0"
                step="1"
                value={values.low_stock_threshold}
                onChange={(event) => updateValue("low_stock_threshold", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-moq">Cantidad mínima (MOQ)</Label>
              <Input
                id="product-moq"
                type="number"
                min="1"
                step="1"
                required
                value={values.moq}
                onChange={(event) => updateValue("moq", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-moq-unit">Unidad del MOQ</Label>
              <Input
                id="product-moq-unit"
                value={values.moq_unit}
                onChange={(event) => updateValue("moq_unit", event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-short-description">Descripción corta</Label>
            <Input
              id="product-short-description"
              value={values.short_description}
              onChange={(event) => updateValue("short_description", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="product-description">Descripción</Label>
            <textarea
              id="product-description"
              value={values.description}
              onChange={(event) => updateValue("description", event.target.value)}
              className="min-h-28 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={values.is_active}
                onChange={(event) => updateValue("is_active", event.target.checked)}
              />
              Activo en la tienda
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={values.track_inventory}
                onChange={(event) => updateValue("track_inventory", event.target.checked)}
              />
              Controlar inventario
            </label>
          </div>

          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? "Guardando…" : "Guardar producto"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/admin/products")}
            >
              Cancelar
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
