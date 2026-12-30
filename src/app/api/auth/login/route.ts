import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);

    // Broad IP rate limit to slow credential stuffing across multiple accounts
    const ipLimit = checkRateLimit(`login-ip:${clientIp}`, {
      limit: 20,
      windowMs: 15 * 60_000,
    });
    if (!ipLimit.allowed) {
      return rateLimitResponse(
        ipLimit,
        "Demasiados intentos de inicio de sesión. Intenta nuevamente en unos minutos."
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      email?: unknown;
      password?: unknown;
    };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email y contraseña son requeridos" },
        { status: 400 }
      );
    }

    // Strict per-account + IP brute-force limit (5 attempts / 15 minutes)
    const accountLimit = checkRateLimit(`login-acct:${clientIp}:${email}`, {
      limit: 5,
      windowMs: 15 * 60_000,
    });
    if (!accountLimit.allowed) {
      return rateLimitResponse(
        accountLimit,
        "Demasiados intentos fallidos para esta cuenta. Espera 15 minutos antes de volver a intentarlo."
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: "Credenciales inválidas" },
        { status: 401 }
      );
    }

    // Session is stored in SSR cookies by @supabase/ssr; do not leak raw tokens in JSON
    return NextResponse.json({
      user: {
        id: data.user.id,
        email: data.user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}
