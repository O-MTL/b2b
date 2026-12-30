import { createClient } from "@/lib/supabase/server";
import { createPayPalOrder, CreatePayPalOrderParams } from "@/lib/paypal";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { NextRequest, NextResponse } from "next/server";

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

    const rl = checkRateLimit(`paypal-create:${user.id}`, {
      limit: 15,
      windowMs: 60_000,
    });
    if (!rl.allowed) return rateLimitResponse(rl);

    const body = await request.json();
    const { orderId } = body;

    if (!orderId) {
      return NextResponse.json({ error: "Order ID requerido" }, { status: 400 });
    }

    // Get order details
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("*, company:companies(*)")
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
        { error: "No tienes permisos para pagar pedidos de esta empresa" },
        { status: 403 }
      );
    }

    if (order.payment_status === "paid") {
      return NextResponse.json({ error: "Pedido ya pagado" }, { status: 400 });
    }
    if (
      order.payment_method !== "paypal" ||
      ["cancelled", "refunded"].includes(order.status) ||
      Number(order.total_amount) <= 0
    ) {
      return NextResponse.json({ error: "Pedido no válido para pago con PayPal" }, { status: 400 });
    }

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/$/, "");
    const addr = order.shipping_address;
    const hasCompleteShippingAddress = Boolean(
      addr?.street?.trim() &&
        addr?.city?.trim() &&
        addr?.postal_code?.trim() &&
        addr?.country?.trim()?.length === 2
    );

    const params: CreatePayPalOrderParams = {
      amount: Number(order.total_amount),
      currency: order.currency,
      referenceId: order.id,
      description: `Pedido ${order.order_number} - ${order.company.name}`,
      returnUrl: `${appUrl}/orders/${order.id}?payment=success`,
      cancelUrl: `${appUrl}/orders/${order.id}?payment=cancelled`,
      buyerEmail: order.company.email,
      shippingAddress: hasCompleteShippingAddress
        ? {
            name: addr.name || order.company.name,
            addressLine1: addr.street.trim(),
            addressLine2: addr.street2?.trim() || undefined,
            adminArea2: addr.city.trim(),
            adminArea1: addr.state?.trim() || addr.city.trim(),
            postalCode: addr.postal_code.trim(),
            countryCode: addr.country.trim().toUpperCase(),
          }
        : undefined,
    };

    const paypalOrder = await createPayPalOrder(params);
    const approveLink = paypalOrder.links.find((link) => link.rel === "approve");
    if (!approveLink?.href) throw new Error("PayPal no devolvió un enlace de aprobación");

    return NextResponse.json({
      id: paypalOrder.id,
      approveUrl: approveLink.href,
    });
  } catch (error) {
    console.error("Create PayPal order error:", error);
    return NextResponse.json(
      { error: "Error creando orden de PayPal" },
      { status: 500 }
    );
  }
}