import { NextRequest, NextResponse } from "next/server";
import { createProduct } from "@/lib/api";
import { getAdminApiContext } from "@/lib/admin-api";
import { slugify } from "@/lib/slug";
import type { CreateProductData } from "@/lib/types";

export async function GET(request: NextRequest) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const search = request.nextUrl.searchParams.get("search")?.trim() || "";
    const status = request.nextUrl.searchParams.get("status")?.trim() || "";

    let query = context.client
      .from("products")
      .select("*, category:categories(*)")
      .order("created_at", { ascending: false })
      .limit(100);

    if (search) {
      query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%`);
    }

    if (status === "active") {
      query = query.eq("is_active", true);
    } else if (status === "inactive") {
      query = query.eq("is_active", false);
    } else if (status === "out_of_stock") {
      query = query.eq("track_inventory", true).lte("stock_quantity", 0);
    } else if (status === "low_stock") {
      query = query.eq("track_inventory", true).gt("stock_quantity", 0);
    }

    const { data, error } = await query;
    if (error) throw error;

    const rows = (data || []).filter((product) => {
      if (status === "low_stock") {
        return Number(product.stock_quantity) <= Number(product.low_stock_threshold ?? 5);
      }
      return true;
    });

    return NextResponse.json({ data: rows });
  } catch (error) {
    console.error("Error listing admin products:", error);
    return NextResponse.json({ error: "No se pudieron cargar los productos" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const sku = typeof body.sku === "string" ? body.sku.trim() : "";
    const price = Number(body.base_price);
    if (!name || !sku || !Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: "Nombre, SKU y precio válido son obligatorios" },
        { status: 400 }
      );
    }

    const productData: CreateProductData = {
      name,
      sku,
      slug: slugify(typeof body.slug === "string" && body.slug.trim() ? body.slug : name),
      description: typeof body.description === "string" ? body.description.trim() : undefined,
      short_description:
        typeof body.short_description === "string" ? body.short_description.trim() : undefined,
      category_id:
        typeof body.category_id === "string" && body.category_id ? body.category_id : undefined,
      base_price: price,
      cost_price: Number.isFinite(Number(body.cost_price)) ? Number(body.cost_price) : 0,
      track_inventory: body.track_inventory !== false,
      stock_quantity: Number.isInteger(body.stock_quantity) ? body.stock_quantity : 0,
      low_stock_threshold: Number.isInteger(body.low_stock_threshold)
        ? body.low_stock_threshold
        : 5,
      allow_backorder: body.allow_backorder === true,
      moq: Number.isInteger(body.moq) && body.moq > 0 ? body.moq : 1,
      moq_unit: typeof body.moq_unit === "string" && body.moq_unit ? body.moq_unit : "unidades",
      is_active: body.is_active !== false,
      is_featured: body.is_featured === true,
      visibility:
        body.visibility === "private" || body.visibility === "hidden" ? body.visibility : "public",
      images: Array.isArray(body.images) ? body.images : [],
      created_by: context.user.id,
    };

    if (!productData.slug) {
      return NextResponse.json({ error: "El nombre no genera un slug válido" }, { status: 400 });
    }

    const product = await createProduct(productData);
    return NextResponse.json({ data: product }, { status: 201 });
  } catch (error) {
    console.error("Error creating product:", error);
    return NextResponse.json(
      { error: "No se pudo crear el producto; verifica que el SKU y slug no estén repetidos" },
      { status: 400 }
    );
  }
}
