import { NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";

export async function GET() {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const supabase = context.client;

    const [
      { count: totalOrders },
      { count: totalCompanies },
      { count: activeCompanies },
      { count: pendingOrders },
      { count: pendingRFQs },
      { data: payments },
      { data: lowStockProducts },
    ] = await Promise.all([
      supabase.from("orders").select("*", { count: "exact", head: true }),
      supabase.from("companies").select("*", { count: "exact", head: true }),
      supabase.from("companies").select("*", { count: "exact", head: true }).eq("status", "active"),
      supabase.from("orders").select("*", { count: "exact", head: true }).in("status", ["draft", "pending_approval"]),
      supabase.from("rfqs").select("*", { count: "exact", head: true }).eq("status", "open"),
      supabase.from("payments").select("amount").eq("status", "paid"),
      supabase
        .from("products")
        .select("stock_quantity, low_stock_threshold")
        .eq("track_inventory", true),
    ]);

    const totalRevenue = payments?.reduce((sum, p) => sum + Number(p.amount || 0), 0) || 0;
    const lowStockCount =
      lowStockProducts?.filter((p) => p.stock_quantity <= p.low_stock_threshold).length || 0;

    return NextResponse.json({
      totalOrders: totalOrders || 0,
      totalRevenue,
      pendingOrders: pendingOrders || 0,
      pendingRFQs: pendingRFQs || 0,
      totalCompanies: totalCompanies || 0,
      activeCompanies: activeCompanies || 0,
      lowStockProducts: lowStockCount,
    });
  } catch (error) {
    console.error("Error fetching admin stats:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
