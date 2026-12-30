import { NextRequest, NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";
import { getOrder } from "@/lib/api";
import { notifyOrderPaid, notifyOrderStatusChanged } from "@/lib/notifications";
import type { Order, OrderStatus, PaymentStatus } from "@/lib/types";

const ALLOWED_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "draft",
  "pending_approval",
  "approved",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
]);

const ALLOWED_PAYMENT_STATUSES: ReadonlySet<PaymentStatus> = new Set([
  "pending",
  "paid",
  "partial",
  "refunded",
  "failed",
]);

function serializeAdminOrder(order: Order) {
  return {
    id: order.id,
    order_number: order.order_number,
    status: order.status,
    payment_status: order.payment_status,
    payment_method: order.payment_method,
    currency: order.currency,
    subtotal: order.subtotal,
    tax_amount: order.tax_amount,
    shipping_amount: order.shipping_amount,
    total_amount: order.total_amount,
    billing_address: order.billing_address,
    shipping_address: order.shipping_address,
    customer_notes: order.customer_notes,
    ordered_at: order.ordered_at,
    approved_at: order.approved_at,
    paid_at: order.paid_at,
    company: order.company
      ? { name: order.company.name, trade_name: order.company.trade_name }
      : null,
    items: (order.items || []).map((item) => ({
      id: item.id,
      name: item.name,
      sku: item.sku,
      quantity: item.quantity,
      unit_price: item.unit_price,
      line_total: item.line_total,
    })),
  };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const { id } = await params;
    const order = await getOrder(id);
    if (!order) {
      return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
    }

    return NextResponse.json({ order: serializeAdminOrder(order) });
  } catch (error) {
    console.error("Error loading admin order:", error);
    return NextResponse.json(
      { error: "No se pudo cargar el pedido" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const { id } = await params;
    const body = (await request.json()) as {
      status?: OrderStatus;
      payment_status?: PaymentStatus;
      cancelled_reason?: string;
    };

    const updates: Record<string, unknown> = {};
    const now = new Date().toISOString();

    if (body.status !== undefined) {
      if (!ALLOWED_ORDER_STATUSES.has(body.status)) {
        return NextResponse.json({ error: "Estado de pedido inválido" }, { status: 400 });
      }
      updates.status = body.status;
      if (body.status === "approved") {
        updates.approved_at = now;
        updates.approved_by = context.user.id;
      } else if (body.status === "shipped") {
        updates.shipped_at = now;
      } else if (body.status === "delivered") {
        updates.delivered_at = now;
      } else if (body.status === "cancelled") {
        updates.cancelled_at = now;
        if (typeof body.cancelled_reason === "string" && body.cancelled_reason.trim()) {
          updates.cancelled_reason = body.cancelled_reason.trim();
        }
      }
    }

    if (body.payment_status !== undefined) {
      if (!ALLOWED_PAYMENT_STATUSES.has(body.payment_status)) {
        return NextResponse.json({ error: "Estado de pago inválido" }, { status: 400 });
      }
      updates.payment_status = body.payment_status;
      if (body.payment_status === "paid") {
        updates.paid_at = now;
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "Se requiere al menos un campo para actualizar (status o payment_status)" },
        { status: 400 }
      );
    }

    const { error: updateError } = await context.client
      .from("orders")
      .update(updates)
      .eq("id", id);

    if (updateError) throw updateError;

    const updatedOrder = await getOrder(id);
    if (!updatedOrder) {
      return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
    }

    if (body.status !== undefined) {
      void notifyOrderStatusChanged(updatedOrder).catch((err) =>
        console.error("Admin order status notification failed:", err)
      );
    }
    if (body.payment_status === "paid") {
      void notifyOrderPaid(updatedOrder).catch((err) =>
        console.error("Admin order payment notification failed:", err)
      );
    }

    return NextResponse.json({ order: serializeAdminOrder(updatedOrder) });
  } catch (error) {
    console.error("Error updating admin order:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el pedido" },
      { status: 500 }
    );
  }
}
