import { NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";

export async function GET() {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const { data: rfqs, error } = await context.client
      .from("rfqs")
      .select("id, rfq_number, status, priority, created_at, company:companies(name, trade_name, email), items:rfq_items(id, quantity)")
      .order("created_at", { ascending: false })
      .limit(5);

    if (error) throw error;

    return NextResponse.json({ data: rfqs || [] });
  } catch (error) {
    console.error("Error fetching recent RFQs:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
