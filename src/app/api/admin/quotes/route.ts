import { NextRequest, NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";
import { createQuote } from "@/lib/api";

export interface CreateAdminQuotePayload {
  rfq_id: string;
  valid_until: string;
  shipping_amount?: number;
  discount_amount?: number;
  terms_conditions?: string;
  notes?: string;
  items: Array<{
    rfq_item_id?: string;
    product_id: string;
    variant_id?: string | null;
    quantity: number;
    unit_price: number;
    discount_percent?: number;
    tax_rate?: number;
  }>;
}

export async function GET() {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const { data, error } = await context.client
      .from("quotes")
      .select(
        "*, rfq:rfqs(id, rfq_number, status), company:companies(id, name, trade_name, email), items:quote_items(*)"
      )
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw error;
    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error("Error listing admin quotes:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar las cotizaciones" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const body = (await request.json()) as Partial<CreateAdminQuotePayload>;
    const rfqId = typeof body.rfq_id === "string" ? body.rfq_id.trim() : "";
    const validUntil = typeof body.valid_until === "string" ? body.valid_until.trim() : "";
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!rfqId || !validUntil || rawItems.length === 0) {
      return NextResponse.json(
        { error: "RFQ, fecha de validez y al menos un producto son obligatorios" },
        { status: 400 }
      );
    }

    const { data: rfq, error: rfqError } = await context.client
      .from("rfqs")
      .select("id, company_id")
      .eq("id", rfqId)
      .maybeSingle();

    if (rfqError) throw rfqError;
    if (!rfq) {
      return NextResponse.json({ error: "RFQ no encontrada" }, { status: 404 });
    }

    const items = rawItems.map((item) => ({
      rfq_item_id: typeof item.rfq_item_id === "string" ? item.rfq_item_id : undefined,
      product_id: typeof item.product_id === "string" ? item.product_id : "",
      variant_id: typeof item.variant_id === "string" && item.variant_id ? item.variant_id : undefined,
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
      discount_percent: Number.isFinite(Number(item.discount_percent))
        ? Number(item.discount_percent)
        : 0,
      tax_rate: Number.isFinite(Number(item.tax_rate)) ? Number(item.tax_rate) : 0,
    }));

    if (
      items.some(
        (item) =>
          !item.product_id ||
          !Number.isInteger(item.quantity) ||
          item.quantity < 1 ||
          !Number.isFinite(item.unit_price) ||
          item.unit_price < 0
      )
    ) {
      return NextResponse.json(
        { error: "Todos los productos deben tener cantidad entera positiva y precio válido" },
        { status: 400 }
      );
    }

    const quote = await createQuote(
      {
        rfq_id: rfq.id,
        company_id: rfq.company_id,
        items,
        discount_amount: Number.isFinite(Number(body.discount_amount))
          ? Math.max(0, Number(body.discount_amount))
          : 0,
        shipping_amount: Number.isFinite(Number(body.shipping_amount))
          ? Math.max(0, Number(body.shipping_amount))
          : 0,
        valid_until: validUntil,
        terms_conditions:
          typeof body.terms_conditions === "string" ? body.terms_conditions.trim() : undefined,
        notes: typeof body.notes === "string" ? body.notes.trim() : undefined,
      },
      context.user.id
    );

    return NextResponse.json({ data: quote }, { status: 201 });
  } catch (error) {
    console.error("Error creating admin quote:", error);
    return NextResponse.json(
      { error: "No se pudo crear la cotización" },
      { status: 500 }
    );
  }
}
