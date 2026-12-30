"use client";

import { useState, useEffect, useCallback } from "react";
import { Tag, Search, MoreHorizontal, Plus, Trash2, Copy, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import type { PriceList, PriceListType } from "@/lib/types";
import { toast } from "@/hooks/use-toast";

const typeConfig: Record<
  PriceListType,
  { label: string; variant: "default" | "success" | "warning" | "info" }
> = {
  standard: { label: "Estándar", variant: "default" },
  volume: { label: "Por Volumen", variant: "info" },
  custom: { label: "Personalizada", variant: "warning" },
  promotional: { label: "Promocional", variant: "success" },
};

export function PriceListsTable() {
  const [priceLists, setPriceLists] = useState<PriceList[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    type: "standard" as PriceListType,
    currency: "USD",
    priority: "0",
  });

  const fetchPriceLists = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("price_lists")
        .select("*, items:price_list_items(count), companies:company_price_lists(count)")
        .order("priority", { ascending: false })
        .limit(50);

      if (error) throw error;
      setPriceLists((data as PriceList[]) || []);
    } catch (error) {
      console.error("Error fetching price lists:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(fetchPriceLists);
  }, [fetchPriceLists]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("price_lists").insert({
        name: form.name.trim(),
        description: form.description.trim() || null,
        type: form.type,
        currency: form.currency,
        priority: Number(form.priority) || 0,
        is_active: true,
        is_default: false,
      });
      if (error) throw error;
      toast({
        title: "Lista creada",
        description: `${form.name.trim()} se agregó correctamente.`,
        variant: "success",
      });
      setForm({ name: "", description: "", type: "standard", currency: "USD", priority: "0" });
      setDialogOpen(false);
      await fetchPriceLists();
    } catch (error) {
      console.error("Error creating price list:", error);
      toast({
        title: "Error",
        description: "No se pudo crear la lista de precios.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (list: PriceList) => {
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("price_lists")
        .update({ is_active: !list.is_active })
        .eq("id", list.id);
      if (error) throw error;
      await fetchPriceLists();
    } catch (error) {
      console.error("Error toggling price list:", error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar esta lista de precios?")) return;
    try {
      const supabase = createClient();
      const { error } = await supabase.from("price_lists").delete().eq("id", id);
      if (error) throw error;
      toast({ title: "Lista eliminada" });
      await fetchPriceLists();
    } catch (error) {
      console.error("Error deleting price list:", error);
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const supabase = createClient();
      const { data: original } = await supabase
        .from("price_lists")
        .select("*, items:price_list_items(*)")
        .eq("id", id)
        .single();

      if (original) {
        const { items, id: _oldId, created_at: _c, updated_at: _u, ...listData } = original;
        void _oldId;
        void _c;
        void _u;
        const { data: newList, error } = await supabase
          .from("price_lists")
          .insert({
            ...listData,
            name: `${listData.name} (Copia)`,
            is_default: false,
          })
          .select()
          .single();

        if (error) throw error;

        if (newList && Array.isArray(items) && items.length > 0) {
          const itemsToInsert = items.map((item: Record<string, unknown>) => ({
            price_list_id: newList.id,
            product_id: item.product_id,
            variant_id: item.variant_id,
            price: item.price,
            min_qty: item.min_qty,
            max_qty: item.max_qty,
          }));
          await supabase.from("price_list_items").insert(itemsToInsert);
        }

        toast({ title: "Lista duplicada", variant: "success" });
        await fetchPriceLists();
      }
    } catch (error) {
      console.error("Error duplicating price list:", error);
    }
  };

  const filteredLists = priceLists.filter((p) => {
    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      p.name.toLowerCase().includes(term) ||
      (p.description?.toLowerCase().includes(term) ?? false)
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
          <Input
            placeholder="Buscar listas de precio..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
            leftIcon={<Search className="h-4 w-4" />}
          />
          <Button type="button" onClick={() => setDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Nueva Lista
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="hidden md:table-cell">Descripción</TableHead>
                  <TableHead className="text-right">Productos</TableHead>
                  <TableHead className="text-right">Empresas Asignadas</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLists.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      <Tag className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No se encontraron listas de precios</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLists.map((list) => (
                    <TableRow key={list.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{list.name}</p>
                          {list.is_default && (
                            <Badge variant="secondary" className="mt-1 text-xs">
                              Por Defecto
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={typeConfig[list.type].variant}>
                          {typeConfig[list.type].label}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {list.description || "Sin descripción"}
                      </TableCell>
                      <TableCell className="text-right">
                        {list.items?.[0]?.count || 0} productos
                      </TableCell>
                      <TableCell className="text-right">
                        {list.companies?.[0]?.count || 0} empresas
                      </TableCell>
                      <TableCell>
                        <Badge variant={list.is_active ? "success" : "destructive"}>
                          {list.is_active ? "Activa" : "Inactiva"}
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
                            <DropdownMenuItem onClick={() => handleToggleActive(list)}>
                              <Power className="mr-2 h-3 w-3" />{" "}
                              {list.is_active ? "Desactivar" : "Activar"}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDuplicate(list.id)}>
                              <Copy className="mr-2 h-3 w-3" /> Duplicar
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleDelete(list.id)}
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
            <DialogTitle>Nueva Lista de Precios</DialogTitle>
            <DialogDescription>
              Crea una lista mayorista estándar, por volumen o promocional.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pl-name">Nombre</Label>
              <Input
                id="pl-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Mayoristas VIP"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pl-desc">Descripción</Label>
              <Input
                id="pl-desc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Descuentos especiales para distribuidores"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pl-type">Tipo</Label>
                <select
                  id="pl-type"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value as PriceListType })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="standard">Estándar</option>
                  <option value="volume">Por Volumen</option>
                  <option value="custom">Personalizada</option>
                  <option value="promotional">Promocional</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pl-currency">Moneda</Label>
                <select
                  id="pl-currency"
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="USD">USD</option>
                  <option value="MXN">MXN</option>
                  <option value="ARS">ARS</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pl-priority">Prioridad</Label>
                <Input
                  id="pl-priority"
                  type="number"
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" loading={saving}>
                Crear Lista
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
