"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, ChevronDown, Package, ShoppingCart, Truck, CheckCircle, XCircle, Clock, Eye, FileText, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Order, OrderStatus, Product } from "@/lib/types";
import { useCart } from "@/hooks/use-cart";
import { toast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";

interface OrdersClientProps {
  user: { id: string; email: string };
  company: { id: string; name: string; trade_name?: string } | null;
  role: string;
}

const statusConfig: Record<OrderStatus, { label: string; variant: "default" | "success" | "warning" | "destructive" | "info"; icon: React.ReactNode }> = {
  draft: { label: "Borrador", variant: "default", icon: <Clock className="h-3 w-3" /> },
  pending_approval: { label: "Pendiente Aprobación", variant: "warning", icon: <Clock className="h-3 w-3" /> },
  approved: { label: "Aprobado", variant: "info", icon: <CheckCircle className="h-3 w-3" /> },
  processing: { label: "Procesando", variant: "default", icon: <Package className="h-3 w-3" /> },
  shipped: { label: "Enviado", variant: "info", icon: <Truck className="h-3 w-3" /> },
  delivered: { label: "Entregado", variant: "success", icon: <CheckCircle className="h-3 w-3" /> },
  cancelled: { label: "Cancelado", variant: "destructive", icon: <XCircle className="h-3 w-3" /> },
  refunded: { label: "Reembolsado", variant: "destructive", icon: <XCircle className="h-3 w-3" /> },
};

const paymentStatusConfig: Record<string, { label: string; variant: "default" | "success" | "warning" | "destructive" | "info" }> = {
  pending: { label: "Pendiente", variant: "warning" },
  paid: { label: "Pagado", variant: "success" },
  partial: { label: "Parcial", variant: "info" },
  refunded: { label: "Reembolsado", variant: "destructive" },
  failed: { label: "Fallido", variant: "destructive" },
};

export function OrdersClient({ user, company, role }: OrdersClientProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const pageSize = 10;
  const { addMultiple } = useCart();
  const router = useRouter();
  const canApprove = role === "admin" || role === "manager";

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const supabase = createClient();
      let query = supabase
        .from("orders")
        .select("*, items:order_items(*, product:products(*), variant:product_variants(*)), payments:payments(*)", { count: "exact" })
        .order("ordered_at", { ascending: false });

      if (company) {
        query = query.eq("company_id", company.id);
      } else {
        query = query.eq("user_id", user.id);
      }

      if (search) {
        query = query.or(`order_number.ilike.%${search}%`);
      }
      if (statusFilter) {
        query = query.eq("status", statusFilter);
      }

      const { data, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1);
      if (error) throw error;

      setOrders(data || []);
      setTotalPages(Math.ceil((count || 0) / pageSize));
    } catch (error) {
      console.error("Error fetching orders:", error);
      setLoadError("No se pudieron cargar los pedidos. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }, [company, page, search, statusFilter, user.id]);

  useEffect(() => {
    void Promise.resolve().then(fetchOrders);
  }, [fetchOrders]);

  const handleReorder = async (order: Order) => {
    if (!company) return;
    const itemsToReorder = order.items || [];

    // Check if all items are still available
    const supabase = createClient();
    const availableItems: Array<{ product: Product & { effective_price?: number }; quantity: number; variantId?: string }> = [];
    const unavailableItems: string[] = [];

    for (const item of itemsToReorder) {
      const { data: product, error } = await supabase
        .from("products")
        .select("*, category:categories(*)")
        .eq("id", item.product_id)
        .single();

      if (error || !product || !product.is_active) {
        unavailableItems.push(item.name || item.product_id);
        continue;
      }

      if (product.track_inventory && product.stock_quantity < item.quantity) {
        unavailableItems.push(`${item.name} (stock insuficiente)`);
        continue;
      }

      // Get effective price for this company
      const { data: price } = await supabase.rpc("get_effective_price", {
        p_company_id: company.id,
        p_product_id: item.product_id,
        p_variant_id: item.variant_id || null,
        p_quantity: item.quantity,
      });

      availableItems.push({
        product: { ...product, effective_price: price || product.base_price },
        quantity: item.quantity,
        variantId: item.variant_id,
      });
    }

    if (unavailableItems.length > 0) {
      // Reorder items individually using useCart's addMultiple
      // addMultiple handles stock warnings internally
    }

    // Add available items to cart
    if (availableItems.length > 0) {
      addMultiple(availableItems);
    }

    // Navigate to cart
    if (availableItems.length > 0) {
      toast({
        title: "Repedido",
        description: `${availableItems.length} productos añadidos al carrito`,
      });
    }

    if (unavailableItems.length > 0) {
      toast({
        title: "Productos no disponibles",
        description: unavailableItems.join(", "),
        variant: "destructive",
      });
    }

    router.push("/cart");
  };

  const handleOrderApproval = async (order: Order, nextStatus: "approved" | "cancelled") => {
    setUpdatingOrderId(order.id);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "No se pudo actualizar el pedido");
      }
      setOrders((current) =>
        current.map((item) =>
          item.id === order.id ? { ...item, status: nextStatus } : item
        )
      );
      toast({
        title: nextStatus === "approved" ? "Pedido aprobado" : "Pedido rechazado",
        description:
          nextStatus === "approved"
            ? `El pedido ${order.order_number} fue aprobado correctamente.`
            : `El pedido ${order.order_number} fue cancelado.`,
        variant: nextStatus === "approved" ? "success" : "default",
      });
    } catch (error) {
      console.error("Error updating order approval:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "No se pudo actualizar el pedido",
        variant: "destructive",
      });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleDownloadInvoice = async (order: Order) => {
    try {
      const response = await fetch(`/orders/${encodeURIComponent(order.id)}/invoice?format=download`);
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Error al descargar factura");
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `factura-${order.order_number || order.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error downloading invoice:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "No se pudo descargar la factura",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto py-8 px-4">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-muted rounded w-1/4" />
          <Card><CardContent className="h-64" /></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Mis Pedidos</h1>
          <p className="text-muted-foreground">Historial y estado de tus pedidos</p>
        </div>
        <Button asChild>
          <a href="/catalog"><Package className="mr-2 h-4 w-4" /> Nuevo Pedido</a>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Lista de Pedidos</CardTitle>
          <div className="flex items-center gap-4">
            <Input
              placeholder="Buscar por número de pedido..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-64"
              leftIcon={<Search className="h-4 w-4" />}
            />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="flex h-10 w-40 items-center px-3 text-sm border border-input bg-background rounded-md"
            >
              <option value="">Todos los estados</option>
              <option value="draft">Borrador</option>
              <option value="pending_approval">Pendiente Aprobación</option>
              <option value="approved">Aprobado</option>
              <option value="processing">Procesando</option>
              <option value="shipped">Enviado</option>
              <option value="delivered">Entregado</option>
              <option value="cancelled">Cancelado</option>
              <option value="refunded">Reembolsado</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {loadError ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center" role="alert">
              <AlertCircle className="h-10 w-10 text-destructive" />
              <p className="text-muted-foreground">{loadError}</p>
              <Button variant="outline" onClick={fetchOrders}>Reintentar</Button>
            </div>
          ) : orders.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingCart className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">
                {company ? "No hay pedidos" : "No se encontró una empresa asociada"}
              </h3>
              <p className="text-muted-foreground mb-4">
                {company
                  ? "Cuando realices pedidos, aparecerán aquí"
                  : "Asocia tu cuenta a una empresa para consultar sus pedidos."}
              </p>
              <Button asChild><a href="/catalog"><Package className="mr-2 h-4 w-4" /> Explorar Catálogo</a></Button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pedido</TableHead>
                      <TableHead className="hidden md:table-cell">Fecha</TableHead>
                      <TableHead className="hidden md:table-cell">Items</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Pago</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-mono font-medium">
                          <a href={`/orders/${order.id}`} className="hover:underline">{order.order_number}</a>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{formatDate(order.ordered_at)}</TableCell>
                        <TableCell className="hidden md:table-cell">{order.items?.length || 0} productos</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(order.total_amount, order.currency)}</TableCell>
                        <TableCell>
                          <Badge variant={statusConfig[order.status].variant} className="gap-1">
                            {statusConfig[order.status].icon}
                            {statusConfig[order.status].label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={paymentStatusConfig[order.payment_status]?.variant || "default"}>
                            {paymentStatusConfig[order.payment_status]?.label || order.payment_status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {canApprove && order.status === "pending_approval" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1 border-green-600/40 text-green-700 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-950"
                                disabled={updatingOrderId === order.id}
                                onClick={() => handleOrderApproval(order, "approved")}
                              >
                                <CheckCircle className="h-3.5 w-3.5" />
                                Aprobar
                              </Button>
                            )}
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon"><ChevronDown className="h-4 w-4" /></Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem asChild>
                                  <a href={`/orders/${order.id}`}><Eye className="mr-2 h-3 w-3" /> Ver Detalles</a>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                  <a href={`/orders/${order.id}/invoice?format=inline`} target="_blank" rel="noopener noreferrer">
                                    <FileText className="mr-2 h-3 w-3" /> Ver Factura
                                  </a>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDownloadInvoice(order)}>
                                  <FileText className="mr-2 h-3 w-3" /> Descargar PDF
                                </DropdownMenuItem>
                                {canApprove && order.status === "pending_approval" && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      disabled={updatingOrderId === order.id}
                                      onClick={() => handleOrderApproval(order, "approved")}
                                    >
                                      <CheckCircle className="mr-2 h-3 w-3 text-green-600" /> Aprobar Pedido
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      disabled={updatingOrderId === order.id}
                                      onClick={() => handleOrderApproval(order, "cancelled")}
                                      className="text-destructive"
                                    >
                                      <XCircle className="mr-2 h-3 w-3" /> Rechazar Pedido
                                    </DropdownMenuItem>
                                  </>
                                )}
                                <DropdownMenuSeparator />
                                {["delivered", "shipped"].includes(order.status) && (
                                  <DropdownMenuItem onClick={() => handleReorder(order)}>
                                    <Package className="mr-2 h-3 w-3" /> Repetir Pedido
                                  </DropdownMenuItem>
                                )}
                                {order.status === "draft" && (
                                  <DropdownMenuItem className="text-destructive">
                                    <XCircle className="mr-2 h-3 w-3" /> Eliminar Borrador
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-6">
                  <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                    <ChevronDown className="h-4 w-4 rotate-180" />
                  </Button>
                  <span className="px-4 text-sm">Página {page} de {totalPages}</span>
                  <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}