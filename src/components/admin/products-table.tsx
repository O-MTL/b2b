"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Package,
  Search,
  MoreHorizontal,
  Edit,
  Trash2,
  Plus,
  ExternalLink,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { Product } from "@/lib/types";
import { toast } from "@/hooks/use-toast";

export function ProductsTable() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      const response = await fetch(`/api/admin/products?${params.toString()}`);
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudieron cargar los productos");
      }
      setProducts(result.data || []);
    } catch (err) {
      console.error("Error fetching products:", err);
      setError(err instanceof Error ? err.message : "No se pudieron cargar los productos");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void Promise.resolve().then(fetchProducts);
  }, [fetchProducts]);

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este producto? Esta acción no se puede deshacer.")) return;
    try {
      const response = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo eliminar el producto");
      }
      toast({
        title: "Producto eliminado",
        description: "El producto se eliminó del catálogo.",
      });
      await fetchProducts();
    } catch (err) {
      console.error("Error deleting product:", err);
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "No se pudo eliminar el producto",
        variant: "destructive",
      });
    }
  };

  const filteredProducts = products.filter((p) => {
    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term);
  });

  if (loading) {
    return (
      <Card>
        <CardContent>
          <Table>
            <TableBody>
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  <div className="animate-pulse flex items-center justify-center gap-2">
                    <div className="h-4 w-8 bg-muted rounded" />
                    <div className="h-4 w-12 bg-muted rounded" />
                    <div className="h-4 w-10 bg-muted rounded" />
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Input
            placeholder="Buscar productos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
            leftIcon={<Search className="h-4 w-4" />}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex h-10 w-40 items-center px-3 text-sm border border-input bg-background rounded-md"
          >
            <option value="">Todos</option>
            <option value="active">Activos</option>
            <option value="inactive">Inactivos</option>
            <option value="low_stock">Stock Bajo</option>
            <option value="out_of_stock">Agotados</option>
          </select>
        </div>
        <Button asChild>
          <Link href="/admin/products/new">
            <Plus className="mr-2 h-4 w-4" /> Nuevo Producto
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {error ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center" role="alert">
            <AlertCircle className="h-10 w-10 text-destructive" />
            <p className="text-sm text-destructive">{error}</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={fetchProducts}>
                Reintentar
              </Button>
              <Button asChild>
                <Link href="/account">Configurar Empresa</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead className="hidden md:table-cell">SKU</TableHead>
                  <TableHead className="hidden md:table-cell">Categoría</TableHead>
                  <TableHead className="text-right">Precio Base</TableHead>
                  <TableHead className="text-right hidden lg:table-cell">Stock</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-10 text-muted-foreground">
                      <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p className="mb-4">No se encontraron productos</p>
                      <Button asChild size="sm">
                        <Link href="/admin/products/new">
                          <Plus className="mr-2 h-4 w-4" /> Agregar Primer Producto
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredProducts.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {product.images?.[0]?.url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={product.images[0].url}
                              alt={product.name}
                              className="h-10 w-10 rounded object-cover"
                            />
                          ) : (
                            <div className="h-10 w-10 rounded bg-muted flex items-center justify-center">
                              <Package className="h-5 w-5 text-muted-foreground" />
                            </div>
                          )}
                          <div>
                            <p className="font-medium">{product.name}</p>
                            {product.has_variants && (
                              <p className="text-xs text-muted-foreground">Con variantes</p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell font-mono text-sm">
                        {product.sku}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {product.category?.name || "Sin categoría"}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(product.base_price)}
                      </TableCell>
                      <TableCell className="text-right hidden lg:table-cell">
                        {product.track_inventory ? (
                          <span
                            className={
                              product.stock_quantity <= product.low_stock_threshold
                                ? "text-destructive"
                                : ""
                            }
                          >
                            {formatNumber(product.stock_quantity)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Sin control</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            !product.is_active
                              ? "destructive"
                              : product.stock_quantity <= 0 && product.track_inventory
                                ? "destructive"
                                : product.stock_quantity <= product.low_stock_threshold &&
                                    product.track_inventory
                                  ? "warning"
                                  : "success"
                          }
                        >
                          {!product.is_active
                            ? "Inactivo"
                            : product.stock_quantity <= 0 && product.track_inventory
                              ? "Agotado"
                              : product.stock_quantity <= product.low_stock_threshold &&
                                  product.track_inventory
                                ? "Stock Bajo"
                                : "Activo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/products/${product.id}/edit`}>
                                <Edit className="mr-2 h-3 w-3" /> Editar
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link href={`/products/${product.slug}`} target="_blank">
                                <ExternalLink className="mr-2 h-3 w-3" /> Ver en tienda
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleDelete(product.id)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-3 w-3" /> Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
