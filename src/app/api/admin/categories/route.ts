import { NextRequest, NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";
import { slugify } from "@/lib/slug";

export async function GET() {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const { data, error } = await context.client
      .from("categories")
      .select("*")
      .order("sort_order")
      .order("name");

    if (error) throw error;
    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error("Error listing categories:", error);
    return NextResponse.json({ error: "No se pudieron cargar las categorías" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });

    const slug = slugify(name);
    if (!slug) return NextResponse.json({ error: "El nombre no genera un slug válido" }, { status: 400 });

    const { data, error } = await context.client
      .from("categories")
      .insert({
        name,
        slug,
        description: typeof body.description === "string" ? body.description.trim() || null : null,
        sort_order: Number.isInteger(body.sort_order) ? body.sort_order : 0,
        is_active: true,
      })
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("Error creating category:", error);
    return NextResponse.json({ error: "No se pudo crear la categoría; verifica que el nombre no esté repetido" }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!id || !name) return NextResponse.json({ error: "Id y nombre son obligatorios" }, { status: 400 });

    const { data, error } = await context.client
      .from("categories")
      .update({
        name,
        slug: slugify(name),
        description: typeof body.description === "string" ? body.description.trim() || null : null,
        is_active: body.is_active !== false,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ data });
  } catch (error) {
    console.error("Error updating category:", error);
    return NextResponse.json({ error: "No se pudo actualizar la categoría" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const id = request.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Id de categoría requerido" }, { status: 400 });

    const { error } = await context.client.from("categories").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting category:", error);
    return NextResponse.json({ error: "No se pudo eliminar la categoría" }, { status: 400 });
  }
}
