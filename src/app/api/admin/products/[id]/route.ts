import { NextRequest, NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";
import { slugify } from "@/lib/slug";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;
    const { id } = await params;

    const { data, error } = await context.client
      .from("products")
      .select("*")
      .eq("id", id)
      .single();

    if (error) throw error;
    return NextResponse.json({ data });
  } catch (error) {
    console.error("Error loading product:", error);
    return NextResponse.json({ error: "No se pudo cargar el producto" }, { status: 404 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;
    const { id } = await params;
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const sku = typeof body.sku === "string" ? body.sku.trim() : "";
    const price = Number(body.base_price);
    const slug = slugify(name);
    if (!name || !sku || !Number.isFinite(price) || price < 0 || !slug) {
      return NextResponse.json({ error: "Nombre, SKU y precio válido son obligatorios" }, { status: 400 });
    }

    const { data, error } = await context.client
      .from("products")
      .update({
        name,
        sku,
        slug,
        description: typeof body.description === "string" ? body.description.trim() : null,
        short_description: typeof body.short_description === "string" ? body.short_description.trim() : null,
        category_id: typeof body.category_id === "string" && body.category_id ? body.category_id : null,
        base_price: price,
        cost_price: Number.isFinite(Number(body.cost_price)) ? Number(body.cost_price) : 0,
        track_inventory: body.track_inventory !== false,
        stock_quantity: Number.isInteger(body.stock_quantity) && body.stock_quantity >= 0 ? body.stock_quantity : 0,
        low_stock_threshold: Number.isInteger(body.low_stock_threshold) && body.low_stock_threshold >= 0 ? body.low_stock_threshold : 5,
        allow_backorder: body.allow_backorder === true,
        moq: Number.isInteger(body.moq) && body.moq > 0 ? body.moq : 1,
        moq_unit: typeof body.moq_unit === "string" && body.moq_unit ? body.moq_unit : "unidades",
        is_active: body.is_active !== false,
        is_featured: body.is_featured === true,
        visibility: body.visibility === "private" || body.visibility === "hidden" ? body.visibility : "public",
        images: Array.isArray(body.images) ? body.images : [],
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ data });
  } catch (error) {
    console.error("Error updating product:", error);
    return NextResponse.json({ error: "No se pudo actualizar el producto" }, { status: 400 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;
    const { id } = await params;
    const { error } = await context.client.from("products").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting product:", error);
    return NextResponse.json({ error: "No se pudo eliminar el producto" }, { status: 400 });
  }
}
