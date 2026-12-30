import { NextRequest, NextResponse } from "next/server";
import { createOrder, OrderValidationError } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import type { Address } from "@/lib/types";

const ALLOWED_PAYMENT_METHODS = new Set(["paypal", "bank_transfer", "credit_terms"]);

type OrderRequest = {
  company_id?: string;
  shipping_address_id?: number;
  shipping_address?: Partial<Address>;
  customer_notes?: string;
  payment_method?: string;
  items?: Array<{
    product_id: string;
    variant_id?: string;
    quantity: number;
  }>;
};

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Debes iniciar sesión para crear un pedido" }, { status: 401 });
    }

    const rl = checkRateLimit(`orders-create:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    if (!rl.allowed) return rateLimitResponse(rl);

    const body = (await request.json()) as OrderRequest;
    if (
      !body.company_id ||
      !Array.isArray(body.items) ||
      body.items.length === 0 ||
      body.items.length > 50
    ) {
      return NextResponse.json(
        { error: "Se requiere una empresa y al menos un producto para crear el pedido" },
        { status: 400 }
      );
    }

    if (
      body.shipping_address_id !== undefined &&
      (!Number.isInteger(body.shipping_address_id) || body.shipping_address_id < 0)
    ) {
      return NextResponse.json({ error: "Dirección de envío inválida" }, { status: 400 });
    }

    const paymentMethod =
      typeof body.payment_method === "string" && ALLOWED_PAYMENT_METHODS.has(body.payment_method)
        ? body.payment_method
        : "paypal";

    let customShippingAddress: Address | undefined;
    if (body.shipping_address) {
      const street = body.shipping_address.street?.trim() || "";
      const city = body.shipping_address.city?.trim() || "";
      const state = body.shipping_address.state?.trim() || "";
      const postalCode = body.shipping_address.postal_code?.trim() || "";
      const country = body.shipping_address.country?.trim() || "MX";

      if (!street || !city || !postalCode) {
        return NextResponse.json(
          { error: "Calle, ciudad y código postal son obligatorios para la dirección de envío" },
          { status: 400 }
        );
      }

      customShippingAddress = {
        name: body.shipping_address.name?.trim() || undefined,
        street,
        street2: body.shipping_address.street2?.trim() || undefined,
        city,
        state,
        postal_code: postalCode,
        country,
        phone: body.shipping_address.phone?.trim() || undefined,
      };
    }

    const invalidItem = body.items.some(
      (item) =>
        !item.product_id ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        (item.variant_id !== undefined && typeof item.variant_id !== "string")
    );
    if (invalidItem) {
      return NextResponse.json(
        { error: "Los productos del pedido deben incluir cantidades válidas" },
        { status: 400 }
      );
    }

    const { data: membership, error: membershipError } = await supabase
      .from("company_users")
      .select("company_id, role")
      .eq("company_id", body.company_id)
      .eq("user_id", user.id)
      .eq("active", true)
      .in("role", ["buyer", "admin", "manager"])
      .maybeSingle();

    if (membershipError) throw membershipError;
    if (!membership) {
      return NextResponse.json(
        { error: "No tienes permisos para realizar pedidos en esta empresa" },
        { status: 403 }
      );
    }

    const order = await createOrder(
      {
        company_id: body.company_id,
        shipping_address_id: body.shipping_address_id,
        shipping_address: customShippingAddress,
        customer_notes: body.customer_notes,
        payment_method: paymentMethod,
        items: body.items,
      },
      user.id
    );

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    console.error("Error creating order:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "No se pudo crear el pedido" },
      { status: error instanceof OrderValidationError ? 400 : 500 }
    );
  }
}
