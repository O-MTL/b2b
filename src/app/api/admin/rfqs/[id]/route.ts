import { NextRequest, NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";
import { createServiceClient } from "@/lib/supabase/server";
import { RFQ, RFQStatus, UserRole } from "@/lib/types";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const supabase = await createServiceClient();

    // Get user
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    // Verify admin/manager role
    const {
      data: membership,
      error: membershipError,
    } = await supabase
      .from("company_users")
      .select("id, company_id, role")
      .eq("user_id", user.id)
      .eq("active", true)
      .in("role", ["admin", "manager"])
      .limit(1)
      .maybeSingle();

    if (membershipError) throw membershipError;
    if (!membership) {
      return NextResponse.json(
        { error: "Not authorized to view this RFQ" },
        { status: 403 }
      );
    }

    // Verify RFQ belongs to the same company
    const { data: rfq } = await supabase
      .from("rfqs")
      .select(
        `
        *,
        company:companies(id, name, trade_name, email)
      `
      )
      .eq("id", params.id)
      .single();

    if (!rfq) {
      return NextResponse.json({ error: "RFQ no encontrada" }, { status: 404 });
    }

    if (rfq.company_id !== membership.company_id) {
      return NextResponse.json(
        { error: "Not authorized to view this RFQ" },
        { status: 403 }
      );
    }

    // Get company users to show names
    const {
      data: companyUsers,
      error: cuError,
    } = await supabase
      .from("company_users")
      .select("user_id, role")
      .eq("company_id", rfq.company_id)
      .eq("active", true);

    if (cuError) throw cuError;

    // Build items with variant info
    let items = [];
    if (rfq.items && rfq.items.length > 0) {
      const productIds = [...new Set(rfq.items.map((i) => i.product_id))];
      const {
        data: products,
        error: pError,
      } = await supabase
        .from("products")
        .select("id, name, sku, slug")
        .in("id", productIds);
      if (pError) throw pError;

      const productMap = new Map(
        products.map((p) => [p.id, { name: p.name, sku: p.sku }])
      );

      items = rfq.items.map((item) => ({
        id: item.id,
        rfq_item_id: item.id,
        product_id: item.product_id,
        product_name: productMap.get(item.product_id)?.name || "Producto",
        product_sku: productMap.get(item.product_id)?.sku || "",
        variant_id: item.variant_id,
        variant_name:
          item.variant_id && rfq.variants
            ? rfq.variants.find((v: any) => v.id === item.variant_id)?.name || "Sin variante"
            : null,
        sku: item.sku || productMap.get(item.product_id)?.sku || "",
        quantity: item.quantity,
        attributes: item.attributes || {},
        lead_time_days: item.lead_time_days || null,
        notes: item.notes || null,
        variant_attributes: item.variant_attributes || {},
      }));
    }

    // Build quotes info
    let quotesInfo = [];
    if (rfq.quotes && rfq.quotes.length > 0) {
      quotesInfo = rfq.quotes.map((q: any) => ({
        id: q.id,
        quote_number: q.quote_number,
        status: q.status,
        total_amount: q.total_amount,
        created_at: q.created_at,
      }));
    }

    // Build variants map
    let variantsMap = new Map<string, any>();
    if (rfq.variants && rfq.variants.length > 0) {
      variantsMap = new Map(
        rfq.variants.map((v: any) => [v.id, { name: v.name, sku: v.sku, attributes: v.attributes }])
      );
    }

    return NextResponse.json({
      data: {
        ...rfq,
        items,
        variantsMap,
        quotes: quotesInfo,
        company_users: companyUsers || [],
      },
    });
  } catch (error) {
    console.error("Error fetching RFQ:", error);
    return NextResponse.json({ error: "No se pudo cargar la RFQ" }, { status: 500 });
  }
}