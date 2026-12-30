import React from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { isPlatformAdminUser } from "@/lib/admin-api";
import { InvoicePDF } from "@/components/orders/invoice-template";
import { getOrder } from "@/lib/api";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function GET(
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

    const rl = checkRateLimit(`invoice-pdf:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    if (!rl.allowed) return rateLimitResponse(rl);

    const { id: orderId } = await params;

    const { data: visibleOrder, error } = await supabase
      .from("orders")
      .select("id, company_id, user_id")
      .eq("id", orderId)
      .maybeSingle();

    if (error) throw error;
    if (!visibleOrder) {
      return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
    }

    if (visibleOrder.user_id !== user.id && !isPlatformAdminUser(user)) {
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("id")
        .eq("user_id", user.id)
        .eq("company_id", visibleOrder.company_id)
        .eq("active", true)
        .maybeSingle();

      if (!companyUser) {
        return NextResponse.json({ error: "No autorizado" }, { status: 403 });
      }
    }

    const orderData = await getOrder(orderId);
    if (!orderData) {
      return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
    }

    const format = request.nextUrl.searchParams.get("format") || "download";
    const pdfBuffer = await renderToBuffer(React.createElement(InvoicePDF, { order: orderData }));
    const filename = `factura-${orderData.order_number || orderId}.pdf`;
    const disposition = format === "inline" ? "inline" : "attachment";

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Error generating invoice PDF:", error);
    return NextResponse.json(
      { error: "Error generando factura PDF" },
      { status: 500 }
    );
  }
}
