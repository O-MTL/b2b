"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle, CreditCard, Download, Eye, FileText, Truck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatCurrency } from "@/lib/utils";

interface OrderItem {
  id: string;
  name: string;
  sku: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

interface OrderData {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  payment_method: string;
  currency: string;
  subtotal: number;
  tax_amount: number;
  shipping_amount: number;
  total_amount: number;
  shipping_address: Record<string, unknown>;
  billing_address: Record<string, unknown>;
  customer_notes?: string | null;
  ordered_at: string;
  company: { name: string; trade_name?: string | null } | null;
  items: OrderItem[];
}

const statusConfig: Record<string, { label: string; variant: string; icon: React.ReactNode }> = {
  draft: { label: "Borrador", variant: "default", icon: <Truck className="h-3 w-3" /> },
  pending_approval: { label: "Pendiente Aprobación", variant: "warning", icon: <Truck className="h-3 w-3" /> },
  approved: { label: "Aprobado", variant: "info", icon: <CheckCircle className="h-3 w-3" /> },
  processing: { label: "Procesando", variant: "default", icon: <Truck className="h-3 w-3" /> },
  shipped: { label: "Enviado", variant: "info", icon: <Truck className="h-3 w-3" /> },
  delivered: { label: "Entregado", variant: "success", icon: <CheckCircle className="h-3 w-3" /> },
  cancelled: { label: "Cancelado", variant: "destructive", icon: <XCircle className="h-3 w-3" /> },
  refunded: { label: "Reembolsado", variant: "destructive", icon: <XCircle className="h-3 w-3" /> },
};

const paymentStatusConfig: Record<string, { label: string; variant: string }> = {
  pending: { label: "Pendiente", variant: "warning" },
  paid: { label: "Pagado", variant: "success" },
  partial: { label: "Parcial", variant: "info" },
  refunded: { label: "Reembolsado", variant: "destructive" },
  failed: { label: "Fallido", variant: "destructive" },
};

function AdminOrderDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`);
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo cargar el pedido");
      }
      setOrder(result.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar el pedido");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(loadOrder);
  }, [loadOrder]);

  const handleOrderUpdate = async (payload: { status?: string; payment_status?: string }) => {
    setUpdating(true);
    setError(null);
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
      setOrder(result.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el pedido");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-sm text-muted-foreground">Cargando pedido...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-background">
        <Card className="max-w-md mx-auto mt-20 px-6">
          <CardHeader>
            <CardTitle>No se encontró el pedido</CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild onClick={() => router.push("/admin/orders")}>
              <Link href="/admin/orders">Volver a pedidos</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isTerminal = ["delivered", "cancelled", "refunded"].includes(order.status);

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto max-w-3xl px-4 py-8">
        <div className="flex items-center justify-between gap-2 mb-6">
          <Button asChild variant="ghost">
            <Link href="/admin/orders">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Volver a pedidos
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/orders/${order.id}`} target="_blank" rel="noopener noreferrer">
                <Eye className="mr-2 h-4 w-4" />
                Ver como cliente
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={`/orders/${order.id}/invoice?format=inline`} target="_blank" rel="noopener noreferrer">
                <FileText className="mr-2 h-4 w-4" />
                Ver Factura
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a
                href={`/orders/${order.id}/invoice?format=download`}
                download={`factura-${order.order_number || order.id}.pdf`}
              >
                <Download className="mr-2 h-4 w-4" />
                Descargar PDF
              </a>
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Pedido {order.order_number}</CardTitle>
            <CardDescription>
              {order.company?.trade_name || order.company?.name || "Empresa"} ·{" "}
              {new Date(order.ordered_at).toLocaleDateString("es-ES")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Badge variant={statusConfig[order.status]?.variant || "default"}>
                  {statusConfig[order.status]?.label || order.status}
                </Badge>
                <Badge variant={paymentStatusConfig[order.payment_status]?.variant || "default"}>
                  Pago: {paymentStatusConfig[order.payment_status]?.label || order.payment_status}
                </Badge>
              </div>
              <div className="flex items-end gap-2">
                <span className="text-right">
                  <span className="text-xl font-bold">
                    {formatCurrency(order.total_amount, order.currency)}
                  </span>
                  <span className="text-sm text-muted-foreground block">
                    {formatCurrency(order.subtotal, order.currency)} subtotal
                  </span>
                </span>
              </div>
            </div>

            {!isTerminal && !["draft"].includes(order.status) ? (
              <div className="flex flex-wrap gap-2">
                {order.status === "pending_approval" && (
                  <>
                    <Button onClick={() => handleOrderUpdate({ status: "approved" })} disabled={updating} variant="success">
                      <CheckCircle className="mr-2 h-4 w-4" /> Aprobar
                    </Button>
                    <Button onClick={() => handleOrderUpdate({ status: "cancelled" })} disabled={updating} variant="destructive">
                      <XCircle className="mr-2 h-4 w-4" /> Rechazar
                    </Button>
                  </>
                )}
                {order.status === "approved" && (
                  <Button onClick={() => handleOrderUpdate({ status: "processing" })} disabled={updating}>
                    <Truck className="mr-2 h-4 w-4" /> Iniciar Procesamiento
                  </Button>
                )}
                {order.status === "processing" && (
                  <Button onClick={() => handleOrderUpdate({ status: "shipped" })} disabled={updating}>
                    <Truck className="mr-2 h-4 w-4" /> Marcar como Enviado
                  </Button>
                )}
                {order.status === "shipped" && (
                  <Button onClick={() => handleOrderUpdate({ status: "delivered" })} disabled={updating} variant="success">
                    <CheckCircle className="mr-2 h-4 w-4" /> Marcar Entregado
                  </Button>
                )}
                {order.payment_status !== "paid" && (
                  <Button
                    onClick={() => handleOrderUpdate({ payment_status: "paid" })}
                    disabled={updating}
                    variant="outline"
                  >
                    <CreditCard className="mr-2 h-4 w-4" /> Marcar como Pagado
                  </Button>
                )}
                {["approved", "processing", "shipped"].includes(order.status) && (
                  <Button onClick={() => handleOrderUpdate({ status: "cancelled" })} disabled={updating} variant="destructive">
                    <XCircle className="mr-2 h-4 w-4" /> Cancelar
                  </Button>
                )}
              </div>
            ) : (
              <Badge variant="secondary">Estado finalizado</Badge>
            )}

            <Separator />

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left pb-3 font-medium text-muted-foreground">Producto</th>
                    <th className="text-center pb-3 font-medium text-muted-foreground">Cant.</th>
                    <th className="text-right pb-3 font-medium text-muted-foreground">Precio Unit.</th>
                    <th className="text-right pb-3 font-medium text-muted-foreground">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id} className="border-b">
                      <td className="py-3">
                        <div>
                          <p className="font-medium">{item.name}</p>
                          <p className="text-xs text-muted-foreground">SKU {item.sku}</p>
                        </div>
                      </td>
                      <td className="text-center py-3">{item.quantity}</td>
                      <td className="text-right py-3">
                        {formatCurrency(item.unit_price, order.currency)}
                      </td>
                      <td className="text-right py-3 font-medium">
                        {formatCurrency(item.line_total, order.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end space-x-2">
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatCurrency(order.subtotal, order.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Impuestos</span>
                  <span>{formatCurrency(order.tax_amount, order.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Envío</span>
                  <span>{formatCurrency(order.shipping_amount, order.currency)}</span>
                </div>
              </div>
              <div className="border-t pt-2 space-y-1 font-bold">
                <div className="flex justify-between text-lg">
                  <span>Total</span>
                  <span>{formatCurrency(order.total_amount, order.currency)}</span>
                </div>
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 sm:grid-cols-2 text-sm">
              <div>
                <p className="font-medium mb-1">Método de pago</p>
                <p className="text-muted-foreground">{order.payment_method}</p>
              </div>
              <div>
                <p className="font-medium mb-1">Dirección de envío</p>
                <p className="text-muted-foreground">
                  {order.shipping_address?.street ? (
                    <>
                      {[order.shipping_address.street, order.shipping_address.street2, order.shipping_address.city, order.shipping_address.state, order.shipping_address.postal_code, order.shipping_address.country]
                        .filter(Boolean)
                        .join(", ")}
                    </>
                  ) : (
                    "Sin dirección especificada"
                  )}
                </p>
              </div>
            </div>

            {order.customer_notes && (
              <p className="text-sm text-muted-foreground">Notas del cliente: {order.customer_notes}</p>
            )}
          </CardContent>
        </Card>

        <div className="mt-8 flex justify-end">
          <Button asChild variant="outline">
            <Link href="/admin/orders">Volver al listado</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function AdminOrderDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-sm text-muted-foreground">Cargando pedido...</p>
        </div>
      }
    >
      <AdminOrderDetailContent />
    </Suspense>
  );
}