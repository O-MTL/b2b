import { createClient } from "@/lib/supabase/server";
import { capturePayPalOrder } from "@/lib/paypal";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { NextRequest, NextResponse } from "next/server";
import { createPayment, createWebhookEvent, getOrder, updateOrderStatus } from "@/lib/api";
import { notifyOrderPaid } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const rl = checkRateLimit(`paypal-capture:${user.id}`, {
      limit: 15,
      windowMs: 60_000,
    });
    if (!rl.allowed) return rateLimitResponse(rl);

    const body = await request.json();
    const { paypalOrderId, orderId } = body;

    if (typeof paypalOrderId !== "string" || typeof orderId !== "string") {
      return NextResponse.json(
        { error: "PayPal Order ID y Order ID requeridos" },
        { status: 400 }
      );
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single();

    if (orderError || !order) {
      return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from("company_users")
      .select("id")
      .eq("company_id", order.company_id)
      .eq("user_id", user.id)
      .eq("active", true)
      .in("role", ["buyer", "admin", "manager"])
      .maybeSingle();

    if (!membership) {
      return NextResponse.json(
        { error: "No tienes permisos para confirmar pagos de esta empresa" },
        { status: 403 }
      );
    }
    if (order.payment_status === "paid") {
      return NextResponse.json({ success: true, alreadyPaid: true });
    }
    if (order.payment_method !== "paypal" || ["cancelled", "refunded"].includes(order.status)) {
      return NextResponse.json({ error: "Pedido no configurado para PayPal" }, { status: 400 });
    }

    const captureResult = await capturePayPalOrder(paypalOrderId);

    if (captureResult.status !== "COMPLETED") {
      return NextResponse.json(
        { error: "Pago no completado", status: captureResult.status },
        { status: 400 }
      );
    }

    const purchaseUnit = captureResult.purchaseUnits?.[0];
    if (!purchaseUnit || purchaseUnit.referenceId !== order.id) {
      return NextResponse.json({ error: "El pago de PayPal no corresponde a este pedido" }, { status: 400 });
    }

    const capture = purchaseUnit.payments?.captures?.[0];
    if (!capture || capture.status !== "COMPLETED") {
      return NextResponse.json(
        { error: "No se encontró captura de pago" },
        { status: 400 }
      );
    }

    const amount = Number(capture.amount?.value);
    if (
      !Number.isFinite(amount) ||
      Math.abs(amount - Number(order.total_amount)) > 0.01 ||
      capture.amount?.currencyCode !== order.currency
    ) {
      return NextResponse.json({ error: "El importe o moneda del pago no coincide con el pedido" }, { status: 400 });
    }
    if (!capture.id) {
      return NextResponse.json({ error: "PayPal no devolvió un identificador de captura" }, { status: 400 });
    }

    const feeAmount = capture.sellerReceivableBreakdown?.paypalFee?.value
      ? Number(capture.sellerReceivableBreakdown.paypalFee.value)
      : 0;

    await createPayment(
      orderId,
      capture.id,
      { paypalOrderId, status: captureResult.status, captureId: capture.id },
      amount,
      feeAmount
    );
    await updateOrderStatus(orderId, "approved", user.id);

    const paidOrder = await getOrder(orderId);
    if (paidOrder) {
      void notifyOrderPaid(paidOrder).catch((err) =>
        console.error("PayPal payment notification failed:", err)
      );
    }

    await createWebhookEvent(
      "order.paid",
      {
        order_id: orderId,
        order_number: order.order_number,
        amount,
        currency: order.currency,
        payment_method: "paypal",
        paypal_capture_id: capture.id,
        company_id: order.company_id,
      },
      "paypal",
      capture.id
    );

    return NextResponse.json({
      success: true,
      captureId: capture.id,
      status: captureResult.status,
    });
  } catch (error) {
    console.error("Capture PayPal order error:", error);
    return NextResponse.json(
      { error: "Error capturando pago de PayPal" },
      { status: 500 }
    );
  }
}