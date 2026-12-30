import { NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";

export async function GET() {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    return NextResponse.json({
      authorized: true,
      userId: context.user.id,
      email: context.user.email || "",
    });
  } catch (error) {
    console.error("Error verifying platform admin:", error);
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
}
