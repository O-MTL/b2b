import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const BUCKET_NAME = "product-images";
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

export async function POST(request: NextRequest) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const rl = checkRateLimit(`admin-upload:${context.user.id}`, {
      limit: 30,
      windowMs: 5 * 60_000,
    });
    if (!rl.allowed) return rateLimitResponse(rl);

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No se envió ninguna imagen" }, { status: 400 });
    }

    const extension = ALLOWED_MIME_TYPES[file.type];
    if (!extension) {
      return NextResponse.json(
        { error: "Formato no permitido. Usa JPG, PNG, WebP, GIF o AVIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "La imagen supera el tamaño máximo de 5 MB." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const filePath = `products/${Date.now()}-${randomUUID()}.${extension}`;

    const { error: uploadError } = await context.client.storage
      .from(BUCKET_NAME)
      .upload(filePath, buffer, {
        contentType: file.type,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return NextResponse.json(
        { error: `No se pudo subir la imagen: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = context.client.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);

    return NextResponse.json(
      {
        url: publicUrlData.publicUrl,
        path: filePath,
        name: file.name,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error handling image upload:", error);
    return NextResponse.json(
      { error: "Error interno al subir la imagen" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const rl = checkRateLimit(`admin-upload:${context.user.id}`, {
      limit: 30,
      windowMs: 5 * 60_000,
    });
    if (!rl.allowed) return rateLimitResponse(rl);

    const body = (await request.json()) as { path?: string };
    const filePath = typeof body.path === "string" ? body.path.trim() : "";
    if (!filePath || !filePath.startsWith("products/")) {
      return NextResponse.json({ error: "Ruta de imagen inválida" }, { status: 400 });
    }

    const { error } = await context.client.storage.from(BUCKET_NAME).remove([filePath]);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting image:", error);
    return NextResponse.json({ error: "No se pudo eliminar la imagen" }, { status: 500 });
  }
}
