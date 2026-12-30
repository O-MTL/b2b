import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { notifyQuoteAccepted } from "@/lib/notifications";

export async function POST(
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
      return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });
    }

    const { id: quoteId } = await params;
    const body = (await request.json().catch(() => ({}))) as { payment_method?: string };
    const paymentMethod =
      body.payment_method && ["paypal", "bank_transfer", "credit_terms"].includes(body.payment_method)
        ? body.payment_method
        : "bank_transfer";

    const serviceClient = await createServiceClient();

    const { data: quote, error: quoteError } = await serviceClient
      .from("quotes")
      .select(
        "*, company:companies(*), items:quote_items(*, product:products(id, sku, name, track_inventory, stock_quantity, allow_backorder), variant:product_variants(id, sku, name, attributes, stock_quantity, allow_backorder))"
      )
      .eq("id", quoteId)
      .single();

    if (quoteError || !quote) {
      return NextResponse.json({ error: "Cotización no encontrada" }, { status: 404 });
    }

    const { data: membership, error: membershipError } = await serviceClient
      .from("company_users")
      .select("role")
      .eq("company_id", quote.company_id)
      .eq("user_id", user.id)
      .eq("active", true)
      .in("role", ["buyer", "admin", "manager"])
      .maybeSingle();

    if (membershipError) throw membershipError;
    if (!membership) {
      return NextResponse.json(
        { error: "No tienes permisos para aceptar cotizaciones de esta empresa" },
        { status: 403 }
      );
    }

    if (quote.status === "rejected" || quote.status === "expired") {
      return NextResponse.json(
        { error: "Esta cotización ya no está disponible para aceptación" },
        { status: 400 }
      );
    }

    const quoteItems = Array.isArray(quote.items) ? quote.items : [];
    if (quoteItems.length === 0) {
      return NextResponse.json(
        { error: "La cotización no contiene productos" },
        { status: 400 }
      );
    }

    const billingAddress = quote.company?.billing_address || {};
    const shippingAddresses = Array.isArray(quote.company?.shipping_addresses)
      ? quote.company.shipping_addresses
      : [];
    const shippingAddress = shippingAddresses[0] || billingAddress;

    const { data: order, error: orderError } = await serviceClient
      .from("orders")
      .insert({
        order_number: "",
        company_id: quote.company_id,
        user_id: user.id,
        status: "approved",
        payment_status: "pending",
        currency: quote.currency || quote.company?.currency || "USD",
        subtotal: quote.subtotal,
        discount_amount: quote.discount_amount || 0,
        tax_amount: quote.tax_amount || 0,
        shipping_amount: quote.shipping_amount || 0,
        total_amount: quote.total_amount,
        billing_address: billingAddress,
        shipping_address: shippingAddress,
        customer_notes: `Pedido generado desde cotización ${quote.quote_number}`,
        payment_method: paymentMethod,
        approved_at: new Date().toISOString(),
        approved_by: user.id,
        metadata: { quote_id: quote.id, quote_number: quote.quote_number, rfq_id: quote.rfq_id },
      })
      .select("*")
      .single();

    if (orderError) throw orderError;

    const orderItemsToInsert = quoteItems.map((item: Record<string, unknown>) => {
      const product = item.product as { sku?: string; name?: string } | null;
      const variant = item.variant as {
        sku?: string;
        name?: string;
        attributes?: Record<string, string>;
      } | null;
      return {
        order_id: order.id,
        product_id: item.product_id,
        variant_id: item.variant_id || null,
        sku: variant?.sku || product?.sku || "SKU",
        name: variant?.name
          ? `${product?.name || "Producto"} - ${variant.name}`
          : product?.name || "Producto",
        attributes: variant?.attributes || {},
        quantity: item.quantity,
        unit_price: item.unit_price,
        discount_percent: item.discount_percent || 0,
        discount_amount: 0,
        tax_rate: item.tax_rate || 0,
        tax_amount: 0,
        line_total: item.line_total,
        fulfilled_quantity: 0,
        shipped_quantity: 0,
        metadata: {},
      };
    });

    const { error: itemsError } = await serviceClient
      .from("order_items")
      .insert(orderItemsToInsert);

    if (itemsError) {
      await serviceClient.from("orders").delete().eq("id", order.id);
      throw itemsError;
    }

    // Deduct stock for tracked products/variants
    for (const item of quoteItems) {
      const product = item.product as {
        id?: string;
        track_inventory?: boolean;
        stock_quantity?: number;
      } | null;
      const variant = item.variant as { id?: string; stock_quantity?: number } | null;
      const qty = Number(item.quantity) || 0;
      if (product?.track_inventory && qty > 0) {
        if (variant?.id) {
          const nextStock = Math.max(0, Number(variant.stock_quantity || 0) - qty);
          await serviceClient
            .from("product_variants")
            .update({ stock_quantity: nextStock })
            .eq("id", variant.id);
        } else if (product.id) {
          const nextStock = Math.max(0, Number(product.stock_quantity || 0) - qty);
          await serviceClient
            .from("products")
            .update({ stock_quantity: nextStock })
            .eq("id", product.id);
        }
      }
    }

    await serviceClient
      .from("quotes")
      .update({ status: "accepted", accepted_at: new Date().toISOString() })
      .eq("id", quote.id);

    if (quote.rfq_id) {
      await serviceClient
        .from("rfqs")
        .update({ status: "accepted" })
        .eq("id", quote.rfq_id);
    }

    void notifyQuoteAccepted(quote, order).catch((err) =>
      console.error("Quote accepted notification failed:", err)
    );

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    console.error("Error accepting quote:", error);
    return NextResponse.json(
      { error: "No se pudo convertir la cotización en pedido" },
      { status: 500 }
    );
  }
}
