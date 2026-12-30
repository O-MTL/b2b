import { NextRequest, NextResponse } from "next/server";
import { getOrder, updateOrderStatus } from "@/lib/api";
import { notifyOrderStatusChanged } from "@/lib/notifications";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import type { Order } from "@/lib/types";

function serializeOrder(order: Order) {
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
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { id } = await params;
    const { data: visibleOrder, error: orderError } = await supabase
      .from("orders")
      .select("id, company_id")
      .eq("id", id)
      .maybeSingle();

    if (orderError) throw orderError;
    if (!visibleOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const { data: membership, error: membershipError } = await supabase
      .from("company_users")
      .select("id")
      .eq("company_id", visibleOrder.company_id)
      .eq("user_id", user.id)
      .eq("active", true)
      .maybeSingle();

    if (membershipError) throw membershipError;
    if (!membership) {
      return NextResponse.json({ error: "Not authorized to view this order" }, { status: 403 });
    }

    const order = await getOrder(id);
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    return NextResponse.json({ order: serializeOrder(order) });
  } catch (error) {
    console.error("Error loading order:", error);
    return NextResponse.json({ error: "Could not load order" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const { id } = await params;
    const body = (await request.json()) as { status?: string; cancelled_reason?: string };
    const nextStatus = body.status;

    if (nextStatus !== "approved" && nextStatus !== "cancelled") {
      return NextResponse.json(
        { error: "Solo se permite aprobar o rechazar/cancelar pedidos pendientes" },
        { status: 400 }
      );
    }

    const { data: visibleOrder, error: orderError } = await supabase
      .from("orders")
      .select("id, company_id, status")
      .eq("id", id)
      .maybeSingle();

    if (orderError) throw orderError;
    if (!visibleOrder) {
      return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
    }

    const { data: membership, error: membershipError } = await supabase
      .from("company_users")
      .select("id, role")
      .eq("company_id", visibleOrder.company_id)
      .eq("user_id", user.id)
      .eq("active", true)
      .in("role", ["admin", "manager"])
      .maybeSingle();

    if (membershipError) throw membershipError;
    if (!membership) {
      return NextResponse.json(
        { error: "Solo administradores o gerentes de la empresa pueden aprobar o rechazar pedidos" },
        { status: 403 }
      );
    }

    if (visibleOrder.status !== "pending_approval") {
      return NextResponse.json(
        { error: "Este pedido ya no se encuentra pendiente de aprobación" },
        { status: 400 }
      );
    }

    await updateOrderStatus(id, nextStatus, user.id);

    if (nextStatus === "cancelled" && typeof body.cancelled_reason === "string" && body.cancelled_reason.trim()) {
      const adminClient = await createServiceClient();
      await adminClient
        .from("orders")
        .update({ cancelled_reason: body.cancelled_reason.trim() })
        .eq("id", id);
    }

    const updatedOrder = await getOrder(id);
    if (!updatedOrder) {
      return NextResponse.json({ error: "Pedido no encontrado tras actualizar" }, { status: 404 });
    }

    void notifyOrderStatusChanged(updatedOrder).catch((err) =>
      console.error("Order approval notification failed:", err)
    );

    return NextResponse.json({ order: serializeOrder(updatedOrder) });
  } catch (error) {
    console.error("Error updating order approval:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el estado del pedido" },
      { status: 500 }
    );
  }
}
