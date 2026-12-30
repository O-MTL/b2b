import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const serviceClient = await createServiceClient();

    const [{ data: items, error: listError }, { count: unreadCount, error: countError }] =
      await Promise.all([
        serviceClient
          .from("notifications")
          .select("id, type, title, message, action_url, read_at, created_at, data")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(30),
        serviceClient
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .is("read_at", null),
      ]);

    if (listError) throw listError;
    if (countError) throw countError;

    return NextResponse.json({
      notifications: items || [],
      unreadCount: unreadCount || 0,
    });
  } catch (error) {
    console.error("Error loading notifications:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar las notificaciones" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      id?: string;
      markAllRead?: boolean;
    };

    const serviceClient = await createServiceClient();
    const now = new Date().toISOString();

    if (body.markAllRead) {
      const { error } = await serviceClient
        .from("notifications")
        .update({ read_at: now })
        .eq("user_id", user.id)
        .is("read_at", null);

      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    if (typeof body.id === "string" && body.id.trim()) {
      const { error } = await serviceClient
        .from("notifications")
        .update({ read_at: now })
        .eq("id", body.id.trim())
        .eq("user_id", user.id);

      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    return NextResponse.json(
      { error: "Indica un id de notificación o markAllRead: true" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Error updating notifications:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar las notificaciones" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const id = request.nextUrl.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "Se requiere el parámetro id" }, { status: 400 });
    }

    const serviceClient = await createServiceClient();
    const { error } = await serviceClient
      .from("notifications")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting notification:", error);
    return NextResponse.json(
      { error: "No se pudo eliminar la notificación" },
      { status: 500 }
    );
  }
}
