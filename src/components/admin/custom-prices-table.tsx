"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, MoreHorizontal, Plus, Trash2, Building2, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { CustomPrice } from "@/lib/types";
import { toast } from "@/hooks/use-toast";

interface SimpleOption {
  id: string;
  label: string;
}

export function CustomPricesTable() {
  const [customPrices, setCustomPrices] = useState<CustomPrice[]>([]);
  const [companies, setCompanies] = useState<SimpleOption[]>([]);
  const [products, setProducts] = useState<SimpleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    company_id: "",
    product_id: "",
    price: "",
    min_qty: "1",
    notes: "",
  });

  const fetchCustomPrices = useCallback(async () => {
    try {
      const supabase = createClient();
      let query = supabase
        .from("custom_prices")
        .select(
          "*, product:products(name, sku), variant:product_variants(name, sku), company:companies(id, name, trade_name)"
        )
        .order("created_at", { ascending: false });

      if (companyFilter) {
        query = query.eq("company_id", companyFilter);
      }

      const [pricesRes, companiesRes, productsRes] = await Promise.all([
        query.limit(100),
        supabase.from("companies").select("id, name, trade_name").order("name").limit(100),
        supabase.from("products").select("id, name, sku").eq("is_active", true).order("name").limit(100),
      ]);

      if (pricesRes.error) throw pricesRes.error;
      setCustomPrices((pricesRes.data as CustomPrice[]) || []);
      setCompanies(
        (companiesRes.data || []).map((c) => ({
          id: c.id,
          label: c.trade_name || c.name,
        }))
      );
      setProducts(
        (productsRes.data || []).map((p) => ({
          id: p.id,
          label: `${p.name} (${p.sku})`,
        }))
      );
    } catch (error) {
      console.error("Error fetching custom prices:", error);
    } finally {
      setLoading(false);
    }
  }, [companyFilter]);

  useEffect(() => {
    void Promise.resolve().then(fetchCustomPrices);
  }, [fetchCustomPrices]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company_id || !form.product_id || !form.price) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("custom_prices").insert({
        company_id: form.company_id,
        product_id: form.product_id,
        price: Number(form.price),
        min_qty: Math.max(1, Number(form.min_qty) || 1),
        notes: form.notes.trim() || null,
      });
      if (error) throw error;
      toast({
        title: "Precio personalizado guardado",
        description: "La empresa verá este precio automáticamente en el catálogo.",
        variant: "success",
      });
      setForm({ company_id: "", product_id: "", price: "", min_qty: "1", notes: "" });
      setDialogOpen(false);
      await fetchCustomPrices();
    } catch (error) {
      console.error("Error creating custom price:", error);
      toast({
        title: "Error",
        description: "No se pudo guardar el precio. Verifica que no esté duplicado.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este precio personalizado?")) return;
    try {
      const supabase = createClient();
      const { error } = await supabase.from("custom_prices").delete().eq("id", id);
      if (error) throw error;
      toast({ title: "Precio eliminado" });
      await fetchCustomPrices();
    } catch (error) {
      console.error("Error deleting custom price:", error);
    }
  };

  const filteredPrices = customPrices.filter((p) => {
    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      (p.product?.name.toLowerCase().includes(term) ?? false) ||
      (p.product?.sku.toLowerCase().includes(term) ?? false) ||
      (p.company?.name.toLowerCase().includes(term) ?? false) ||
      (p.company?.trade_name?.toLowerCase().includes(term) ?? false)
    );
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
    <>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 flex-wrap">
            <Input
              placeholder="Buscar precios..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64"
              leftIcon={<Search className="h-4 w-4" />}
            />
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="flex h-10 w-56 items-center px-3 text-sm border border-input bg-background rounded-md"
            >
              <option value="">Todas las empresas</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <Button type="button" onClick={() => setDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Nuevo Precio
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empresa</TableHead>
                  <TableHead>Producto</TableHead>
                  <TableHead className="hidden md:table-cell">Variante</TableHead>
                  <TableHead className="text-right">Precio</TableHead>
                  <TableHead className="text-right">Cant. Mín</TableHead>
                  <TableHead className="hidden lg:table-cell">Válido</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPrices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex gap-2">
                          <Building2 className="h-12 w-12 opacity-50" />
                          <Package className="h-12 w-12 opacity-50" />
                        </div>
                        <p>No se encontraron precios personalizados</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredPrices.map((price) => (
                    <TableRow key={price.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">
                            {price.company?.trade_name || price.company?.name}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{price.product?.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">
                            {price.product?.sku}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {price.variant ? (
                          <>
                            <p className="text-sm">{price.variant.name}</p>
                            <p className="text-xs text-muted-foreground font-mono">
                              {price.variant.sku}
                            </p>
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(price.price)}
                      </TableCell>
                      <TableCell className="text-right">
                        {price.min_qty > 1 ? `${price.min_qty}+` : "1+"}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                        {price.valid_from && formatDate(price.valid_from)}
                        {price.valid_from && price.valid_until && " - "}
                        {price.valid_until && formatDate(price.valid_until)}
                        {!price.valid_from && !price.valid_until && "Indefinido"}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => handleDelete(price.id)}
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
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuevo Precio Personalizado</DialogTitle>
            <DialogDescription>
              Asigna un precio exclusivo por empresa y producto (tiene mayor prioridad que el
              precio base y listas).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cp-company">Empresa</Label>
              <select
                id="cp-company"
                required
                value={form.company_id}
                onChange={(e) => setForm({ ...form, company_id: e.target.value })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Selecciona una empresa</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-product">Producto</Label>
              <select
                id="cp-product"
                required
                value={form.product_id}
                onChange={(e) => setForm({ ...form, product_id: e.target.value })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Selecciona un producto</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cp-price">Precio Especial</Label>
                <Input
                  id="cp-price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-min">Cantidad Mínima</Label>
                <Input
                  id="cp-min"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={form.min_qty}
                  onChange={(e) => setForm({ ...form, min_qty: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-notes">Notas (opcional)</Label>
              <Input
                id="cp-notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Acuerdo comercial anual"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" loading={saving}>
                Guardar Precio
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
