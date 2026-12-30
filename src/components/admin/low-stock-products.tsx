"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Package, AlertTriangle, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createClient } from "@/lib/supabase/client";

interface LowStockProduct {
  id: string;
  sku: string;
  name: string;
  stock_quantity: number;
  low_stock_threshold: number;
  track_inventory: boolean;
}

export function LowStockProducts() {
  const [products, setProducts] = useState<LowStockProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLowStockProducts() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("products")
          .select("id, sku, name, stock_quantity, low_stock_threshold, track_inventory")
          .eq("track_inventory", true)
          .lte("stock_quantity", 999999) // We'll filter in JS
          .order("stock_quantity", { ascending: true })
          .limit(50);

        if (error) throw error;

        const lowStock = data?.filter(
          (p) => p.stock_quantity <= p.low_stock_threshold
        ).slice(0, 10) || [];

        setProducts(lowStock);
      } catch (error) {
        console.error("Error fetching low stock products:", error);
      } finally {
        setLoading(false);
      }
    }

    void loadLowStockProducts();
  }, []);

  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            Stock Bajo
          </CardTitle>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/products?filter=low_stock">Ver todos <ExternalLink className="ml-1 h-3 w-3" /></Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse flex items-center gap-4">
                <div className="h-10 w-10 bg-muted rounded" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          Stock Bajo
        </CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/admin/products?filter=low_stock">Ver todos <ExternalLink className="ml-1 h-3 w-3" /></Link>
        </Button>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Todos los productos tienen stock suficiente</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead className="hidden md:table-cell">SKU</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead className="text-right">Mínimo</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const isOutOfStock = product.stock_quantity <= 0;
                  return (
                    <TableRow key={product.id}>
                      <TableCell>
                        <Link href={`/admin/products/${product.id}`} className="font-medium hover:underline">
                          {product.name}
                        </Link>
                      </TableCell>
                      <TableCell className="hidden md:table-cell font-mono text-sm">
                        {product.sku}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {product.stock_quantity}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {product.low_stock_threshold}
                      </TableCell>
                      <TableCell>
                        <Badge variant={isOutOfStock ? "destructive" : "warning"}>
                          {isOutOfStock ? "Agotado" : "Stock Bajo"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}