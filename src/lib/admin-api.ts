import "server-only";

import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

const PLATFORM_ADMIN_ROLES = new Set(["superadmin", "admin"]);

export function getConfiguredPlatformAdminEmails(): Set<string> {
  return new Set(
    (process.env.PLATFORM_ADMIN_EMAILS || "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isPlatformAdminUser(user: {
  email?: string | null;
  app_metadata?: Record<string, unknown> | null;
}): boolean {
  const platformRole = user.app_metadata?.platform_role;
  if (typeof platformRole === "string" && PLATFORM_ADMIN_ROLES.has(platformRole)) {
    return true;
  }

  if (typeof user.email === "string" && user.email) {
    const allowedEmails = getConfiguredPlatformAdminEmails();
    if (allowedEmails.has(user.email.toLowerCase())) {
      return true;
    }
  }

  return false;
}

export async function getAdminApiContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { response: NextResponse.json({ error: "No autenticado" }, { status: 401 }) };
  }

  if (!isPlatformAdminUser(user)) {
    return {
      response: NextResponse.json(
        { error: "No autorizado: se requieren permisos de administrador de plataforma" },
        { status: 403 }
      ),
    };
  }

  return {
    response: null,
    client: await createServiceClient(),
    user,
  };
}
