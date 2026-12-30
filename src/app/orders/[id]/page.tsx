"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Landmark,
  Package,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Header } from "@/components/layout/header";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils";

type OrderDetails = {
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
  shipping_address: {
    name?: string;
    street: string;
    street2?: string;
    city: string;
    state: string;
    postal_code: string;
    country: string;
  };
  customer_notes?: string | null;
  ordered_at: string;
  company: { name: string; trade_name?: string | null } | null;
  items: Array<{
    id: string;
    name: string;
    sku: string;
    quantity: number;
    unit_price: number;
    line_total: number;
  }>;
};

type HeaderUser = {
  id: string;
  email: string;
  user_metadata?: { full_name?: string; avatar_url?: string };
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  draft: "Borrador",
  pending_approval: "Pendiente de Aprobación",
  approved: "Aprobado",
  processing: "Procesando",
  shipped: "Enviado",
  delivered: "Entregado",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "Pendiente",
  paid: "Pagado",
  partial: "Parcial",
  refunded: "Reembolsado",
  failed: "Fallido",
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  paypal: "PayPal",
  bank_transfer: "Transferencia Bancaria",
  credit_terms: "Crédito Empresarial",
};

function OrderDetailContent() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [headerUser, setHeaderUser] = useState<HeaderUser | null>(null);
  const [headerCompany, setHeaderCompany] = useState<{ name: string; trade_name?: string } | null>(
    null
  );
  const [headerRole, setHeaderRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [updatingApproval, setUpdatingApproval] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    const response = await fetch(`/api/orders/${encodeURIComponent(id)}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "No se pudo cargar el pedido");
    setOrder(result.order);
  }, [id]);

  useEffect(() => {
    let active = true;

    const loadHeaderContext = async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active || !user) return;
        setHeaderUser({
          id: user.id,
          email: user.email || "",
          user_metadata: {
            full_name:
              typeof user.user_metadata?.full_name === "string"
                ? user.user_metadata.full_name
                : undefined,
            avatar_url:
              typeof user.user_metadata?.avatar_url === "string"
                ? user.user_metadata.avatar_url
                : undefined,
          },
        });
        const { data: membership } = await supabase
          .from("company_users")
          .select("company_id, role")
          .eq("user_id", user.id)
          .eq("active", true)
          .limit(1)
          .maybeSingle();
        if (membership && active) {
          setHeaderRole(membership.role || null);
          const { data: comp } = await supabase
            .from("companies")
            .select("name, trade_name")
            .eq("id", membership.company_id)
            .single();
          if (comp && active) {
            setHeaderCompany({ name: comp.name, trade_name: comp.trade_name || undefined });
          }
        }
      } catch {
        // Non-blocking for order display
      }
    };

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        await Promise.all([loadHeaderContext(), loadOrder()]);
        const query = new URLSearchParams(window.location.search);
        const paymentState = query.get("payment");
        const paypalOrderId = query.get("token");
        const justCreated = query.get("created") === "1";

        if (paymentState === "success" && paypalOrderId) {
          setNotice("Confirmando el pago con PayPal...");
          const response = await fetch("/api/paypal/capture", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: id, paypalOrderId }),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "No se pudo confirmar el pago");
          await loadOrder();
          setNotice("Pago confirmado correctamente.");
          window.history.replaceState({}, "", `/orders/${encodeURIComponent(id)}`);
        } else if (paymentState === "success") {
          throw new Error("PayPal no devolvió el identificador de la transacción.");
        } else if (paymentState === "cancelled") {
          setNotice("El pago fue cancelado. Puedes intentarlo de nuevo cuando quieras.");
          window.history.replaceState({}, "", `/orders/${encodeURIComponent(id)}`);
        } else if (justCreated) {
          setNotice("¡Pedido creado correctamente! Aquí tienes el resumen y estado de pago.");
          window.history.replaceState({}, "", `/orders/${encodeURIComponent(id)}`);
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el pedido");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [id, loadOrder]);

  const handleApprovalAction = async (nextStatus: "approved" | "cancelled") => {
    setUpdatingApproval(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "No se pudo actualizar el estado del pedido");
      }
      setOrder(result.order);
      setNotice(
        nextStatus === "approved"
          ? "Pedido aprobado correctamente."
          : "Pedido rechazado y cancelado."
      );
    } catch (approvalError) {
      setError(
        approvalError instanceof Error
          ? approvalError.message
          : "No se pudo actualizar el estado del pedido"
      );
    } finally {
      setUpdatingApproval(false);
    }
  };

  const handlePay = async () => {
    setPaying(true);
    setError(null);
    try {
      const response = await fetch("/api/paypal/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo iniciar el pago");
      if (!result.approveUrl) throw new Error("PayPal no devolvió el enlace de pago");
      window.location.assign(result.approveUrl);
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : "No se pudo iniciar el pago");
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header user={headerUser} company={headerCompany} role={headerRole} />
        <main className="container mx-auto max-w-3xl px-4 py-12 text-center">
          Cargando pedido...
        </main>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-background">
        <Header user={headerUser} company={headerCompany} role={headerRole} />
        <main className="container mx-auto max-w-3xl px-4 py-12">
          <p role="alert" className="text-destructive">
            {error || "No se encontró el pedido."}
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/orders">Volver a pedidos</Link>
          </Button>
        </main>
      </div>
    );
  }

  const canPayWithPayPal =
    order.payment_method === "paypal" &&
    order.payment_status !== "paid" &&
    order.status !== "cancelled" &&
    order.status !== "refunded";

  const canApproveOrder =
    order.status === "pending_approval" &&
    (headerRole === "admin" || headerRole === "manager");

  return (
    <div className="min-h-screen bg-background">
      <Header user={headerUser} company={headerCompany} role={headerRole} />
      <main className="container mx-auto max-w-3xl space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button asChild variant="ghost" className="-ml-3">
            <Link href="/orders">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Volver a pedidos
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <a
                href={`/orders/${order.id}/invoice?format=inline`}
                target="_blank"
                rel="noopener noreferrer"
              >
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
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>Pedido {order.order_number}</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  {order.company?.trade_name || order.company?.name || "Empresa"} ·{" "}
                  {new Date(order.ordered_at).toLocaleDateString("es-ES")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant={order.status === "cancelled" ? "destructive" : "secondary"}>
                  {ORDER_STATUS_LABELS[order.status] || order.status}
                </Badge>
                <Badge variant={order.payment_status === "paid" ? "success" : "warning"}>
                  Pago: {PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {notice && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-800 dark:text-green-200"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}
            {error && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
              >
                {error}
              </p>
            )}

            {canApproveOrder && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
                <div className="text-sm">
                  <p className="font-medium">Este pedido requiere aprobación</p>
                  <p className="text-muted-foreground">
                    Como {headerRole === "admin" ? "administrador" : "gerente"}, puedes aprobarlo o rechazarlo directamente.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="success"
                    disabled={updatingApproval}
                    onClick={() => handleApprovalAction("approved")}
                  >
                    <CheckCircle2 className="mr-1.5 h-4 w-4" />
                    Aprobar Pedido
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={updatingApproval}
                    onClick={() => handleApprovalAction("cancelled")}
                  >
                    <XCircle className="mr-1.5 h-4 w-4" />
                    Rechazar
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-4">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-sm text-muted-foreground">
                      SKU {item.sku} · Cantidad {item.quantity}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {formatCurrency(item.unit_price, order.currency)} por unidad
                    </p>
                  </div>
                  <p className="font-medium">{formatCurrency(item.line_total, order.currency)}</p>
                </div>
              ))}
            </div>

            <Separator />

            <div className="space-y-2 text-sm">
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
              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span>{formatCurrency(order.total_amount, order.currency)}</span>
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 sm:grid-cols-2 text-sm">
              <div>
                <p className="font-medium mb-1">Método de pago</p>
                <p className="text-muted-foreground">
                  {PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method || "PayPal"}
                </p>
              </div>
              <div>
                <p className="font-medium mb-1">Dirección de envío</p>
                <p className="text-muted-foreground">
                  {order.shipping_address?.street ? (
                    <>
                      {order.shipping_address.name ? `${order.shipping_address.name} · ` : ""}
                      {[
                        order.shipping_address.street,
                        order.shipping_address.street2,
                        order.shipping_address.city,
                        order.shipping_address.state,
                        order.shipping_address.postal_code,
                        order.shipping_address.country,
                      ]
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
              <p className="text-sm text-muted-foreground">Notas: {order.customer_notes}</p>
            )}

            {canPayWithPayPal && (
              <Button className="w-full" size="lg" onClick={handlePay} loading={paying}>
                <CreditCard className="mr-2 h-4 w-4" />
                Pagar con PayPal ({formatCurrency(order.total_amount, order.currency)})
              </Button>
            )}

            {order.payment_method === "bank_transfer" && order.payment_status !== "paid" && (
              <div className="rounded-lg border bg-muted/40 p-4 space-y-2 text-sm">
                <div className="flex items-center gap-2 font-medium">
                  <Landmark className="h-4 w-4 text-primary" />
                  Instrucciones para Transferencia Bancaria
                </div>
                <p className="text-muted-foreground">
                  Realiza la transferencia por{" "}
                  <strong>{formatCurrency(order.total_amount, order.currency)}</strong> indicando
                  como referencia el número de pedido <strong>{order.order_number}</strong>. Una
                  vez verificado el pago, actualizaremos el estado a <em>Pagado</em>.
                </p>
              </div>
            )}

            {order.payment_method === "credit_terms" && order.payment_status !== "paid" && (
              <div className="rounded-lg border bg-muted/40 p-4 space-y-2 text-sm">
                <div className="flex items-center gap-2 font-medium">
                  <FileText className="h-4 w-4 text-primary" />
                  Pedido registrado a Crédito Empresarial
                </div>
                <p className="text-muted-foreground">
                  Tu orden <strong>{order.order_number}</strong> quedó registrada bajo tus
                  condiciones comerciales B2B. Puedes descargar la factura desde el botón superior.
                </p>
              </div>
            )}

            {order.payment_status === "paid" && (
              <p className="flex items-center justify-center gap-2 text-sm text-green-700">
                <Package className="h-4 w-4" />
                Pago recibido
              </p>
            )}

            <div className="flex justify-center pt-2">
              <Button asChild variant="outline">
                <Link href="/catalog">Seguir comprando en el catálogo</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default function OrderDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-sm text-muted-foreground">Cargando pedido...</p>
        </div>
      }
    >
      <OrderDetailContent />
    </Suspense>
  );
}
