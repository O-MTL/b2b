"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  ChevronDown,
  Package,
  Tag,
  ShoppingCart,
  AlertTriangle,
  Plus,
  Settings,
  Building2,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { Category, Company, Product, UserRole } from "@/lib/types";
import { useCart } from "@/hooks/use-cart";
import { CompanySetupCard } from "@/components/company/company-setup-card";

interface CatalogClientProps {
  title?: string;
  user?: {
    id: string;
    email: string;
  } | null;
  company: {
    id: string;
    name: string;
    trade_name?: string;
    currency?: string;
  } | null;
  role?: UserRole | null;
  onCompanyCreated?: (company: Company, role: UserRole) => void;
}

export function CatalogClient({
  user,
  company,
  role,
  title = "Catálogo de Productos",
  onCompanyCreated,
}: CatalogClientProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [sortBy, setSortBy] = useState("name");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [showCompanySetup, setShowCompanySetup] = useState(false);
  const pageSize = 12;

  const isAdmin = role === "admin" || role === "manager";
  const hasActiveFilters = Boolean(search.trim() || categoryFilter);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currency = company?.currency || "USD";

  const { addToCart, getItemCount, getSubtotal } = useCart();
  const cartItemCount = getItemCount();
  const cartSubtotal = getSubtotal();

  const fetchCategories = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .eq("is_active", true)
        .order("sort_order");
      if (error) throw error;
      setCategories(data || []);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error !== null && "message" in error
            ? String((error as { message: unknown }).message)
            : String(error);
      console.warn("Error fetching categories:", msg);
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const sortColumn =
        sortBy === "price_asc" || sortBy === "price_desc"
          ? "base_price"
          : sortBy === "created_at"
            ? "created_at"
            : "name";
      const ascending = sortBy === "name" || sortBy === "price_asc";

      let query = supabase
        .from("products")
        .select("*, category:categories(*)", { count: "exact" })
        .eq("is_active", true)
        .order(sortColumn, { ascending });

      if (user) {
        query = query.in("visibility", ["public", "private"]);
      } else {
        query = query.eq("visibility", "public");
      }

      if (search.trim()) {
        const term = search.trim();
        query = query.or(
          `name.ilike.%${term}%,sku.ilike.%${term}%,description.ilike.%${term}%`
        );
      }
      if (categoryFilter) {
        query = query.eq("category_id", categoryFilter);
      }

      const { data, error, count } = await query.range(
        (page - 1) * pageSize,
        page * pageSize - 1
      );
      if (error) throw error;

      setTotalCount(count || 0);

      // If company is logged in, fetch effective prices
      if (company && data) {
        const productsWithPrices = await Promise.all(
          data.map(async (product) => {
            const { data: price } = await supabase.rpc("get_effective_price", {
              p_company_id: company.id,
              p_product_id: product.id,
              p_variant_id: null,
              p_quantity: product.moq || 1,
            });
            return { ...product, effective_price: price ?? product.base_price };
          })
        );
        setProducts(productsWithPrices);
      } else {
        setProducts(data?.map((p) => ({ ...p, effective_price: p.base_price })) || []);
      }
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error !== null && "message" in error
            ? String((error as { message: unknown }).message)
            : String(error);
      console.warn("Error fetching products:", msg);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, company, page, search, sortBy, user]);

  useEffect(() => {
    void Promise.resolve().then(() => Promise.all([fetchCategories(), fetchProducts()]));
  }, [fetchCategories, fetchProducts]);

  const handleAddToCart = (product: Product) => {
    const qty = product.moq || 1;
    addToCart(product, qty);
  };

  const resetFilters = () => {
    setSearch("");
    setCategoryFilter("");
    setSortBy("name");
    setPage(1);
  };

  if (loading) {
    return (
      <div className="container mx-auto py-8 px-4">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-muted rounded w-1/4" />
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <Card key={i}>
                <CardContent className="h-64 pt-6">
                  <div className="h-4 bg-muted rounded w-full mb-4" />
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-4 bg-muted rounded w-1/2 mt-4" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="text-muted-foreground">
            {company
              ? `Precios para ${company.trade_name || company.name}`
              : "Precios de lista pública"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              <Button asChild>
                <Link href="/admin/products/new">
                  <Plus className="mr-2 h-4 w-4" />
                  Agregar Producto
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/admin/products">
                  <Settings className="mr-2 h-4 w-4" />
                  Gestionar Catálogo
                </Link>
              </Button>
            </>
          )}
          {cartItemCount > 0 && (
            <Button asChild variant={isAdmin ? "secondary" : "default"}>
              <Link href="/cart">
                <ShoppingCart className="mr-2 h-4 w-4" />
                Ir al Carrito ({cartItemCount}) · {formatCurrency(cartSubtotal, currency)}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {user && !company && (
        <div className="mb-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-primary/25 bg-primary/5 p-4">
            <div className="flex items-start gap-3">
              <Building2 className="h-5 w-5 text-primary mt-0.5 shrink-0" />
              <div className="text-sm">
                <p className="font-medium">Configura tu empresa para administrar productos y comprar</p>
                <p className="text-muted-foreground">
                  Tu cuenta aún no tiene una empresa asociada. Regístrala en segundos para acceder al
                  panel de productos y finalizar pedidos en el carrito.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => setShowCompanySetup((prev) => !prev)}
              className="shrink-0"
            >
              {showCompanySetup ? "Ocultar formulario" : "Configurar Empresa"}
            </Button>
          </div>

          {showCompanySetup && (
            <CompanySetupCard
              defaultEmail={user.email}
              onSuccess={(createdCompany, assignedRole) => {
                setShowCompanySetup(false);
                onCompanyCreated?.(createdCompany, assignedRole);
              }}
            />
          )}
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        <aside className="lg:w-64 flex-shrink-0">
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-6">
                <div className="space-y-2">
                  <Label className="font-medium">Buscar</Label>
                  <Input
                    placeholder="Buscar productos..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    leftIcon={<Search className="h-4 w-4" />}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="font-medium">Categoría</Label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setPage(1);
                    }}
                    className="flex h-10 w-full items-center px-3 text-sm border border-input bg-background rounded-md"
                  >
                    <option value="">Todas las categorías</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label className="font-medium">Ordenar por</Label>
                  <select
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(e.target.value);
                      setPage(1);
                    }}
                    className="flex h-10 w-full items-center px-3 text-sm border border-input bg-background rounded-md"
                  >
                    <option value="name">Nombre (A-Z)</option>
                    <option value="price_asc">Precio: Menor a Mayor</option>
                    <option value="price_desc">Precio: Mayor a Menor</option>
                    <option value="created_at">Más Recientes</option>
                  </select>
                </div>

                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetFilters}
                    className="w-full"
                  >
                    <RotateCcw className="mr-2 h-3.5 w-3.5" />
                    Limpiar filtros
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </aside>

        <div className="flex-1">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Button
                variant={viewMode === "grid" ? "default" : "outline"}
                size="icon"
                onClick={() => setViewMode("grid")}
                aria-label="Vista en cuadrícula"
              >
                <Package className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === "list" ? "default" : "outline"}
                size="icon"
                onClick={() => setViewMode("list")}
                aria-label="Vista en lista"
              >
                <Tag className="h-4 w-4" />
              </Button>
            </div>
            <span className="text-sm text-muted-foreground">
              {products.length} de {totalCount} {totalCount === 1 ? "producto" : "productos"}
            </span>
          </div>

          {products.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center space-y-4">
                <Package className="h-12 w-12 mx-auto opacity-50" />
                {hasActiveFilters ? (
                  <>
                    <div className="space-y-1">
                      <h3 className="text-lg font-medium">No se encontraron productos</h3>
                      <p className="text-muted-foreground">
                        Intenta ajustar o limpiar tus filtros de búsqueda
                      </p>
                    </div>
                    <Button variant="outline" onClick={resetFilters}>
                      <RotateCcw className="mr-2 h-4 w-4" />
                      Limpiar filtros
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="space-y-1">
                      <h3 className="text-lg font-medium">Tu catálogo aún no tiene productos</h3>
                      <p className="text-muted-foreground max-w-md mx-auto">
                        {isAdmin
                          ? "Agrega tu primer producto desde el panel de administración para que aparezca aquí y los clientes puedan comprarlo."
                          : user && !company
                            ? "Primero configura tu empresa para habilitar el panel de administración y agregar productos al catálogo."
                            : "Aún no hay productos publicados en el catálogo."}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      {isAdmin && (
                        <>
                          <Button asChild>
                            <Link href="/admin/products/new">
                              <Plus className="mr-2 h-4 w-4" />
                              Agregar Primer Producto
                            </Link>
                          </Button>
                          <Button asChild variant="outline">
                            <Link href="/admin/categories">
                              <Tag className="mr-2 h-4 w-4" />
                              Gestionar Categorías
                            </Link>
                          </Button>
                        </>
                      )}
                      {user && !company && (
                        <Button onClick={() => setShowCompanySetup(true)}>
                          <Building2 className="mr-2 h-4 w-4" />
                          Configurar Mi Empresa
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ) : (
            <>
              {viewMode === "grid" ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      company={company}
                      currency={currency}
                      onAddToCart={handleAddToCart}
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {products.map((product) => (
                    <ProductListItem
                      key={product.id}
                      product={product}
                      company={company}
                      currency={currency}
                      onAddToCart={handleAddToCart}
                    />
                  ))}
                </div>
              )}

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-8">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    <ChevronDown className="h-4 w-4 rotate-180" />
                  </Button>
                  <span className="px-4 text-sm">
                    Página {page} de {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ProductCard({
  product,
  company,
  currency,
  onAddToCart,
}: {
  product: Product & { effective_price?: number };
  company: CatalogClientProps["company"];
  currency: string;
  onAddToCart: (p: Product) => void;
}) {
  const showPrice = !!company || product.visibility === "public";
  const effectivePrice = product.effective_price ?? product.base_price;
  const isOutOfStock =
    product.track_inventory && !product.allow_backorder && product.stock_quantity <= 0;
  const isLowStock =
    product.track_inventory &&
    product.stock_quantity > 0 &&
    product.stock_quantity <= product.low_stock_threshold;

  return (
    <Card className="h-full flex flex-col transition-shadow hover:shadow-lg overflow-hidden">
      <Link
        href={`/products/${product.slug}`}
        className="relative aspect-square overflow-hidden bg-muted flex items-center justify-center"
      >
        {product.images?.[0]?.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.images[0].url}
            alt={product.name}
            className="object-cover w-full h-full transition-transform hover:scale-105"
          />
        ) : (
          <Package className="h-12 w-12 text-muted-foreground/50" />
        )}
        {!product.is_active && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <Badge variant="destructive">No Disponible</Badge>
          </div>
        )}
        {isLowStock && (
          <div className="absolute top-2 right-2">
            <Badge variant="warning">
              <AlertTriangle className="mr-1 h-3 w-3" />
              Stock Bajo
            </Badge>
          </div>
        )}
        {isOutOfStock && (
          <div className="absolute top-2 right-2">
            <Badge variant="destructive">Agotado</Badge>
          </div>
        )}
      </Link>
      <CardContent className="p-4 flex-1">
        {product.category && (
          <Badge variant="secondary" className="mb-2 text-xs">
            {product.category.name}
          </Badge>
        )}
        <Link href={`/products/${product.slug}`} className="hover:underline">
          <h3 className="font-medium text-lg mb-1 line-clamp-1">{product.name}</h3>
        </Link>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
          {product.short_description || product.description?.slice(0, 100)}
        </p>
        <div className="flex items-center justify-between gap-2">
          <div>
            {showPrice ? (
              <span className="text-xl font-bold">{formatCurrency(effectivePrice, currency)}</span>
            ) : (
              <span className="text-sm font-medium text-muted-foreground">Inicia sesión</span>
            )}
            {product.compare_at_price && effectivePrice < product.compare_at_price && (
              <span className="ml-2 text-sm text-muted-foreground line-through">
                {formatCurrency(product.compare_at_price, currency)}
              </span>
            )}
          </div>
          <span className="text-xs text-muted-foreground">
            MOQ: {product.moq} {product.moq_unit}
          </span>
        </div>
      </CardContent>
      <CardFooter className="p-4 pt-0 gap-2">
        <Button
          className="w-full"
          disabled={!product.is_active || isOutOfStock}
          onClick={() => onAddToCart(product)}
        >
          <ShoppingCart className="mr-2 h-4 w-4" />
          {isOutOfStock ? "Agotado" : "Agregar al Carrito"}
        </Button>
      </CardFooter>
    </Card>
  );
}

function ProductListItem({
  product,
  company,
  currency,
  onAddToCart,
}: {
  product: Product & { effective_price?: number };
  company: CatalogClientProps["company"];
  currency: string;
  onAddToCart: (p: Product) => void;
}) {
  const showPrice = !!company || product.visibility === "public";
  const effectivePrice = product.effective_price ?? product.base_price;
  const isOutOfStock =
    product.track_inventory && !product.allow_backorder && product.stock_quantity <= 0;

  return (
    <Card>
      <CardContent className="py-4">
        <div className="flex items-center gap-4">
          <Link
            href={`/products/${product.slug}`}
            className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded bg-muted flex items-center justify-center"
          >
            {product.images?.[0]?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.images[0].url}
                alt={product.name}
                className="object-cover w-full h-full"
              />
            ) : (
              <Package className="h-8 w-8 text-muted-foreground/50" />
            )}
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Link href={`/products/${product.slug}`} className="font-medium truncate hover:underline">
                {product.name}
              </Link>
              {product.category && (
                <Badge variant="secondary" className="text-xs">
                  {product.category.name}
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground truncate">
              {product.short_description || product.description?.slice(0, 100)}
            </p>
            <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground flex-wrap">
              <span>SKU: {product.sku}</span>
              <span>
                MOQ: {product.moq} {product.moq_unit}
              </span>
              {product.track_inventory && (
                <Badge
                  variant={
                    product.stock_quantity <= 0
                      ? "destructive"
                      : product.stock_quantity <= product.low_stock_threshold
                        ? "warning"
                        : "success"
                  }
                >
                  {product.stock_quantity <= 0
                    ? "Agotado"
                    : product.stock_quantity <= product.low_stock_threshold
                      ? "Stock Bajo"
                      : `Stock: ${formatNumber(product.stock_quantity)}`}
                </Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              {showPrice ? (
                <>
                  <div className="text-lg font-bold">
                    {formatCurrency(effectivePrice, currency)}
                  </div>
                  {product.compare_at_price && effectivePrice < product.compare_at_price && (
                    <div className="text-sm text-muted-foreground line-through">
                      {formatCurrency(product.compare_at_price, currency)}
                    </div>
                  )}
                </>
              ) : (
                <Button variant="ghost" size="sm" asChild>
                  <Link href={`/products/${product.slug}`}>Ver Detalle</Link>
                </Button>
              )}
            </div>
            {showPrice && (
              <Button
                onClick={() => onAddToCart(product)}
                disabled={!product.is_active || isOutOfStock}
              >
                <ShoppingCart className="mr-2 h-4 w-4" />
                Agregar
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
