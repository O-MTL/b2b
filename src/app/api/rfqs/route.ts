import { NextRequest, NextResponse } from "next/server";
import { createRFQ } from "@/lib/api";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import type { CreateRFQData } from "@/lib/types";

const allowedPriorities = ["low", "normal", "high", "urgent"] as const;

export async function POST(request: NextRequest) {
  try {
    const authClient = await createClient();
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });

    const rl = checkRateLimit(`rfqs-create:${user.id}`, {
      limit: 15,
      windowMs: 60_000,
    });
    if (!rl.allowed) return rateLimitResponse(rl);

    const body = await request.json();
    const companyId = typeof body.company_id === "string" ? body.company_id : "";
    if (!companyId || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ error: "Selecciona una empresa y al menos un producto" }, { status: 400 });
    }

    const { data: membership, error: membershipError } = await authClient
      .from("company_users")
      .select("id, role")
      .eq("user_id", user.id)
      .eq("company_id", companyId)
      .eq("active", true)
      .in("role", ["buyer", "admin", "manager"])
      .maybeSingle();

    if (membershipError) throw membershipError;
    if (!membership) return NextResponse.json({ error: "No tienes permiso para solicitar cotizaciones para esta empresa" }, { status: 403 });

    const serviceClient = await createServiceClient();
    const { data: company, error: companyError } = await serviceClient
      .from("companies")
      .select("currency, billing_address")
      .eq("id", companyId)
      .single();
    if (companyError) throw companyError;

    const items: CreateRFQData["items"] = (body.items as unknown[]).map((rawItem) => {
      const item = rawItem && typeof rawItem === "object"
        ? rawItem as Record<string, unknown>
        : {};
      return {
      product_id: typeof item.product_id === "string" ? item.product_id : "",
      variant_id: typeof item.variant_id === "string" ? item.variant_id : undefined,
      quantity: Number(item.quantity),
      target_price: item.target_price === "" || item.target_price == null ? undefined : Number(item.target_price),
      notes: typeof item.notes === "string" ? item.notes.trim() : undefined,
      };
    });

    if (items.some((item) => !item.product_id || !Number.isInteger(item.quantity) || item.quantity < 1)) {
      return NextResponse.json({ error: "Cada producto debe tener una cantidad entera mayor a cero" }, { status: 400 });
    }
    if (items.some((item) => item.target_price !== undefined && (!Number.isFinite(item.target_price) || item.target_price < 0))) {
      return NextResponse.json({ error: "El precio objetivo debe ser un importe válido" }, { status: 400 });
    }

    const productIds = [...new Set(items.map((item) => item.product_id))];
    const { data: products, error: productsError } = await serviceClient
      .from("products")
      .select("id, is_active, visibility")
      .in("id", productIds);
    if (productsError) throw productsError;
    const productRows = (products || []) as Array<{ id: string; is_active: boolean; visibility: string }>;
    if (
      productRows.length !== productIds.length ||
      productRows.some((product) => !product.is_active || product.visibility === "hidden")
    ) {
      return NextResponse.json({ error: "Uno o más productos ya no están disponibles" }, { status: 400 });
    }

    for (const item of items) {
      if (!item.variant_id) continue;
      const { data: variant, error: variantError } = await serviceClient
        .from("product_variants")
        .select("id")
        .eq("id", item.variant_id)
        .eq("product_id", item.product_id)
        .eq("is_active", true)
        .maybeSingle();
      if (variantError) throw variantError;
      if (!variant) return NextResponse.json({ error: "Una variante seleccionada ya no está disponible" }, { status: 400 });
    }

    const priority = allowedPriorities.includes(body.priority) ? body.priority : "normal";
    const rfqData: CreateRFQData = {
      company_id: companyId,
      items,
      priority,
      notes: typeof body.notes === "string" ? body.notes.trim() : undefined,
      shipping_address: company.billing_address || undefined,
      currency: company.currency || "USD",
    };

    const rfq = await createRFQ(rfqData, user.id);
    return NextResponse.json({ data: rfq }, { status: 201 });
  } catch (error) {
    console.error("Error creating RFQ:", error);
    return NextResponse.json({ error: "No se pudo crear la solicitud de cotización" }, { status: 500 });
  }
}
