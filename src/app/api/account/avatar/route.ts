import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const BUCKET_NAME = "avatars";
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

function extractOwnedAvatarPath(avatarUrl: unknown, userId: string): string | null {
  if (typeof avatarUrl !== "string" || !avatarUrl) return null;
  const marker = `/storage/v1/object/public/${BUCKET_NAME}/`;
  const idx = avatarUrl.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = decodeURIComponent(avatarUrl.slice(idx + marker.length).split("?")[0]);
  if (!rawPath.startsWith(`${userId}/`)) return null;
  return rawPath;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const rl = checkRateLimit(`avatar-upload:${user.id}`, {
      limit: 20,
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

    const serviceClient = await createServiceClient();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const filePath = `${user.id}/${Date.now()}-${randomUUID()}.${extension}`;

    const { error: uploadError } = await serviceClient.storage
      .from(BUCKET_NAME)
      .upload(filePath, buffer, {
        contentType: file.type,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error("Avatar upload error:", uploadError);
      return NextResponse.json(
        { error: `No se pudo subir la imagen: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = serviceClient.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);
    const publicUrl = publicUrlData.publicUrl;

    const previousPath = extractOwnedAvatarPath(user.user_metadata?.avatar_url, user.id);

    const { error: updateError } = await serviceClient.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...(user.user_metadata || {}),
        avatar_url: publicUrl,
      },
    });

    if (updateError) {
      await serviceClient.storage.from(BUCKET_NAME).remove([filePath]);
      return NextResponse.json(
        { error: `No se pudo actualizar el perfil: ${updateError.message}` },
        { status: 500 }
      );
    }

    if (previousPath && previousPath !== filePath) {
      await serviceClient.storage.from(BUCKET_NAME).remove([previousPath]);
    }

    return NextResponse.json({ url: publicUrl, path: filePath }, { status: 201 });
  } catch (error) {
    console.error("Error handling avatar upload:", error);
    return NextResponse.json(
      { error: "Error interno al subir la foto de perfil" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const rl = checkRateLimit(`avatar-upload:${user.id}`, {
      limit: 20,
      windowMs: 5 * 60_000,
    });
    if (!rl.allowed) return rateLimitResponse(rl);

    const serviceClient = await createServiceClient();
    const previousPath = extractOwnedAvatarPath(user.user_metadata?.avatar_url, user.id);

    const { error: updateError } = await serviceClient.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...(user.user_metadata || {}),
        avatar_url: null,
      },
    });

    if (updateError) {
      return NextResponse.json(
        { error: `No se pudo eliminar la foto: ${updateError.message}` },
        { status: 500 }
      );
    }

    if (previousPath) {
      await serviceClient.storage.from(BUCKET_NAME).remove([previousPath]);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting avatar:", error);
    return NextResponse.json(
      { error: "Error interno al eliminar la foto de perfil" },
      { status: 500 }
    );
  }
}
