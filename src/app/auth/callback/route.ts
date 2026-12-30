import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const errorParam = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");
  const next = sanitizeNextPath(searchParams.get("next"));

  if (errorParam) {
    const message = errorDescription || errorParam;
    return NextResponse.redirect(
      `${origin}/auth/login?error=${encodeURIComponent(message)}`
    );
  }

  if (code) {
    const supabase = await createClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError) {
      return NextResponse.redirect(
        `${origin}/auth/login?error=${encodeURIComponent(exchangeError.message)}`
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const pendingName =
        typeof user.user_metadata?.pending_company_name === "string"
          ? user.user_metadata.pending_company_name.trim()
          : "";
      const pendingTaxId =
        typeof user.user_metadata?.pending_company_tax_id === "string"
          ? user.user_metadata.pending_company_tax_id.trim()
          : "";

      if (pendingName && pendingTaxId) {
        try {
          const serviceClient = await createServiceClient();
          const { data: existing } = await serviceClient
            .from("company_users")
            .select("id")
            .eq("user_id", user.id)
            .eq("active", true)
            .limit(1)
            .maybeSingle();

          if (!existing) {
            const { data: company } = await serviceClient
              .from("companies")
              .insert({
                name: pendingName,
                trade_name: pendingName,
                tax_id: pendingTaxId,
                email: user.email || "",
                status: "active",
                billing_address: {
                  street: "",
                  city: "",
                  state: "",
                  postal_code: "",
                  country: "MX",
                },
                shipping_addresses: [],
                created_by: user.id,
              })
              .select("id")
              .single();

            if (company) {
              await serviceClient.from("company_users").insert({
                company_id: company.id,
                user_id: user.id,
                role: "admin",
                is_primary: true,
                active: true,
                accepted_at: new Date().toISOString(),
              });
            }
          }
        } catch (setupError) {
          console.error("Deferred company setup failed:", setupError);
        }
      }
    }

    const forwardedHost = request.headers.get("x-forwarded-host");
    const isLocalEnv = process.env.NODE_ENV === "development";
    if (!isLocalEnv && forwardedHost) {
      return NextResponse.redirect(`https://${forwardedHost}${next}`);
    }
    return NextResponse.redirect(`${origin}${next}`);
  }

  return NextResponse.redirect(
    `${origin}/auth/login?error=${encodeURIComponent("No se recibió el código de autenticación.")}`
  );
}
