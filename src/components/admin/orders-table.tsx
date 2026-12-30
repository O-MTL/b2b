"use client";

import { useState, useEffect, useCallback } from "react";
import { ShoppingCart, Search, MoreHorizontal, Eye, Truck, CheckCircle, XCircle, Clock, FileText, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { toast } from "@/hooks/use-toast";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Order, OrderStatus, PaymentStatus } from "@/lib/types";

const statusConfig: Record<OrderStatus, { label: string; variant: "default" | "success" | "warning" | "destructive" | "info"; icon: React.ReactNode }> = {
  draft: { label: "Borrador", variant: "default", icon: <Clock className="h-3 w-3" /> },
  pending_approval: { label: "Pendiente Aprobación", variant: "warning", icon: <Clock className="h-3 w-3" /> },
  approved: { label: "Aprobado", variant: "info", icon: <CheckCircle className="h-3 w-3" /> },
  processing: { label: "Procesando", variant: "default", icon: <Truck className="h-3 w-3" /> },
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

export function OrdersTable() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  const fetchOrders = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      const response = await fetch(`/api/admin/orders${params.toString() ? `?${params.toString()}` : ""}`);
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudieron cargar los pedidos");
      }
      setOrders(result.data || []);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Error desconocido";
      console.error("Error fetching orders:", msg);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void Promise.resolve().then(fetchOrders);
  }, [fetchOrders]);

  const handleOrderUpdate = async (
    id: string,
    payload: { status?: OrderStatus; payment_status?: PaymentStatus },
    successMessage: string
  ) => {
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "No se pudo actualizar el pedido");
      }
      toast({
        title: "Pedido actualizado",
        description: successMessage,
        variant: "success",
      });
      await fetchOrders();
    } catch (error) {
      console.error("Error updating order:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "No se pudo actualizar el pedido",
        variant: "destructive",
      });
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      o.order_number.toLowerCase().includes(term) ||
      o.company?.name.toLowerCase().includes(term) ||
      o.company?.trade_name?.toLowerCase().includes(term)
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
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-4">
          <Input
            placeholder="Buscar pedidos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
            leftIcon={<Search className="h-4 w-4" />}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex h-10 w-48 items-center px-3 text-sm border border-input bg-background rounded-md"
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
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pedido</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead className="hidden md:table-cell">Fecha</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Pago</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    <ShoppingCart className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No se encontraron pedidos</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono font-medium">
                      <a href={`/admin/orders/${order.id}`} className="hover:underline">
                        {order.order_number}
                      </a>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{order.company?.trade_name || order.company?.name}</p>
                        <p className="text-xs text-muted-foreground">{order.company?.email}</p>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {formatDate(order.ordered_at)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(order.total_amount, order.currency)}
                    </TableCell>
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
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <a href={`/admin/orders/${order.id}`}>
                              <Eye className="mr-2 h-3 w-3" /> Ver Detalles
                            </a>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <a href={`/orders/${order.id}/invoice?format=inline`} target="_blank" rel="noopener noreferrer">
                              <FileText className="mr-2 h-3 w-3" /> Ver Factura PDF
                            </a>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {order.status === "pending_approval" && (
                            <>
                              <DropdownMenuItem
                                onClick={() =>
                                  handleOrderUpdate(
                                    order.id,
                                    { status: "approved" },
                                    `Pedido ${order.order_number} aprobado.`
                                  )
                                }
                              >
                                <CheckCircle className="mr-2 h-3 w-3 text-green-600" /> Aprobar
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  handleOrderUpdate(
                                    order.id,
                                    { status: "cancelled" },
                                    `Pedido ${order.order_number} rechazado.`
                                  )
                                }
                                className="text-destructive"
                              >
                                <XCircle className="mr-2 h-3 w-3" /> Rechazar
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                            </>
                          )}
                          {order.payment_status !== "paid" &&
                            !["cancelled", "refunded"].includes(order.status) && (
                              <DropdownMenuItem
                                onClick={() =>
                                  handleOrderUpdate(
                                    order.id,
                                    { payment_status: "paid" },
                                    `Pago registrado para ${order.order_number}.`
                                  )
                                }
                              >
                                <CreditCard className="mr-2 h-3 w-3" /> Marcar como Pagado
                              </DropdownMenuItem>
                            )}
                          {order.status === "approved" && (
                            <DropdownMenuItem
                              onClick={() =>
                                handleOrderUpdate(
                                  order.id,
                                  { status: "processing" },
                                  `Pedido ${order.order_number} en procesamiento.`
                                )
                              }
                            >
                              <Truck className="mr-2 h-3 w-3" /> Iniciar Procesamiento
                            </DropdownMenuItem>
                          )}
                          {order.status === "processing" && (
                            <DropdownMenuItem
                              onClick={() =>
                                handleOrderUpdate(
                                  order.id,
                                  { status: "shipped" },
                                  `Pedido ${order.order_number} marcado como enviado.`
                                )
                              }
                            >
                              <Truck className="mr-2 h-3 w-3" /> Marcar como Enviado
                            </DropdownMenuItem>
                          )}
                          {order.status === "shipped" && (
                            <DropdownMenuItem
                              onClick={() =>
                                handleOrderUpdate(
                                  order.id,
                                  { status: "delivered" },
                                  `Pedido ${order.order_number} marcado como entregado.`
                                )
                              }
                            >
                              <CheckCircle className="mr-2 h-3 w-3" /> Marcar Entregado
                            </DropdownMenuItem>
                          )}
                          {["approved", "processing", "shipped"].includes(order.status) && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() =>
                                  handleOrderUpdate(
                                    order.id,
                                    { status: "cancelled" },
                                    `Pedido ${order.order_number} cancelado.`
                                  )
                                }
                                className="text-destructive"
                              >
                                <XCircle className="mr-2 h-3 w-3" /> Cancelar
                              </DropdownMenuItem>
                            </>
                          )}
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
  );
}