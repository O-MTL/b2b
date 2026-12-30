import { NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";

export async function GET() {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const { data: orders, error } = await context.client
      .from("orders")
      .select("id, order_number, status, payment_status, total_amount, currency, ordered_at, company:companies(name, trade_name, email)")
      .order("ordered_at", { ascending: false })
      .limit(5);

    if (error) throw error;

    return NextResponse.json({ data: orders || [] });
  } catch (error) {
    console.error("Error fetching recent orders:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
