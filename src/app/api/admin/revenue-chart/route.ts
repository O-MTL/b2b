import { NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";

export async function GET() {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const months = Array.from({ length: 12 }, (_, i) => {
      const date = new Date();
      date.setMonth(date.getMonth() - (11 - i));
      return date.toISOString().slice(0, 7);
    });

    const { data: payments } = await context.client
      .from("payments")
      .select("amount, created_at")
      .eq("status", "paid")
      .gte("created_at", new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString());

    const revenueByMonth =
      payments?.reduce((acc, payment) => {
        const month = payment.created_at.slice(0, 7);
        acc[month] = (acc[month] || 0) + Number(payment.amount || 0);
        return acc;
      }, {} as Record<string, number>) || {};

    const chartData = months.map((month) => ({
      month: month.slice(5) + "/" + month.slice(2, 4),
      revenue: revenueByMonth[month] || 0,
    }));

    return NextResponse.json(chartData);
  } catch (error) {
    console.error("Error fetching revenue chart data:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
