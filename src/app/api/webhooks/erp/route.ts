import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { processWebhookEvents } from "@/lib/api";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

function verifyBearerSecret(authHeader: string | null, expectedSecret: string): boolean {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }
  const provided = Buffer.from(authHeader.slice("Bearer ".length), "utf8");
  const expected = Buffer.from(expectedSecret, "utf8");
  if (provided.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(provided, expected);
}

// Called only by an authenticated cron job / scheduler via POST with Bearer CRON_SECRET
export async function POST(request: NextRequest) {
  try {
    const rl = checkRateLimit(`webhooks-erp:${getClientIp(request)}`, {
      limit: 30,
      windowMs: 60_000,
    });
    if (!rl.allowed) return rateLimitResponse(rl);

    const cronSecret = process.env.CRON_SECRET?.trim();
    if (!cronSecret) {
      return NextResponse.json(
        { error: "Endpoint no configurado" },
        { status: 503 }
      );
    }

    const authHeader = request.headers.get("authorization");
    if (!verifyBearerSecret(authHeader, cronSecret)) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await processWebhookEvents();

    return NextResponse.json({ success: true, message: "Webhooks procesados" });
  } catch (error) {
    console.error("Process webhooks error:", error);
    return NextResponse.json(
      { error: "Error procesando webhooks" },
      { status: 500 }
    );
  }
}
