import { NextRequest, NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";

export async function GET(request: NextRequest) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const status = request.nextUrl.searchParams.get("status")?.trim() || "";

    let query = context.client
      .from("orders")
      .select("*, company:companies(name, trade_name, email), items:order_items(*), payments:payments(*)")
      .order("ordered_at", { ascending: false })
      .limit(100);

    if (status) {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error("Error listing admin orders:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los pedidos" },
      { status: 500 }
    );
  }
}
