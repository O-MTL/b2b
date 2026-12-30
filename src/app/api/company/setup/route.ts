import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

interface SetupCompanyPayload {
  name?: string;
  trade_name?: string;
  tax_id?: string;
  email?: string;
  phone?: string;
  currency?: string;
  billing_address?: {
    street?: string;
    street2?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    country?: string;
  };
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Debes iniciar sesión para registrar una empresa" }, { status: 401 });
    }

    const rl = checkRateLimit(`company-setup:${user.id}`, {
      limit: 5,
      windowMs: 15 * 60_000,
    });
    if (!rl.allowed) return rateLimitResponse(rl);

    const serviceClient = await createServiceClient();

    // Check if user already has an active company
    const { data: existingMembership, error: existingError } = await serviceClient
      .from("company_users")
      .select("company_id, role")
      .eq("user_id", user.id)
      .eq("active", true)
      .limit(1)
      .maybeSingle();

    if (existingError) throw existingError;

    if (existingMembership) {
      const { data: existingCompany, error: companyFetchError } = await serviceClient
        .from("companies")
        .select("*")
        .eq("id", existingMembership.company_id)
        .single();

      if (companyFetchError) throw companyFetchError;
      return NextResponse.json({
        company: existingCompany,
        role: existingMembership.role,
        alreadyLinked: true,
      });
    }

    const body = (await request.json()) as SetupCompanyPayload;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const tradeName = typeof body.trade_name === "string" ? body.trade_name.trim() : "";
    const taxId = typeof body.tax_id === "string" ? body.tax_id.trim() : "";
    const email =
      typeof body.email === "string" && body.email.trim()
        ? body.email.trim()
        : user.email || "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const currency =
      typeof body.currency === "string" && body.currency.trim().length === 3
        ? body.currency.trim().toUpperCase()
        : "USD";

    if (!name || !taxId || !email) {
      return NextResponse.json(
        { error: "Nombre de empresa, RFC/NIF/CUIT y email son obligatorios" },
        { status: 400 }
      );
    }

    const billingAddress = {
      street: body.billing_address?.street?.trim() || "",
      street2: body.billing_address?.street2?.trim() || "",
      city: body.billing_address?.city?.trim() || "",
      state: body.billing_address?.state?.trim() || "",
      postal_code: body.billing_address?.postal_code?.trim() || "",
      country: body.billing_address?.country?.trim() || "MX",
    };

    const { data: company, error: companyError } = await serviceClient
      .from("companies")
      .insert({
        name,
        trade_name: tradeName || name,
        tax_id: taxId,
        email,
        phone: phone || null,
        status: "active",
        currency,
        billing_address: billingAddress,
        shipping_addresses: [],
        created_by: user.id,
      })
      .select("*")
      .single();

    if (companyError) {
      if (companyError.code === "23505") {
        return NextResponse.json(
          { error: "Ya existe una empresa registrada con ese RFC/NIF/CUIT" },
          { status: 409 }
        );
      }
      throw companyError;
    }

    const { error: linkError } = await serviceClient.from("company_users").insert({
      company_id: company.id,
      user_id: user.id,
      role: "admin",
      is_primary: true,
      active: true,
      accepted_at: new Date().toISOString(),
    });

    if (linkError) {
      await serviceClient.from("companies").delete().eq("id", company.id);
      throw linkError;
    }

    return NextResponse.json(
      { company, role: "admin", alreadyLinked: false },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error setting up company:", error);
    const pgError = error as { code?: string; message?: string };
    if (pgError?.code === "PGRST205" || pgError?.code === "42P01") {
      return NextResponse.json(
        {
          error:
            "Faltan las tablas en Supabase. Ejecuta el archivo supabase-schema.sql en el SQL Editor de tu proyecto Supabase y vuelve a intentar.",
        },
        { status: 500 }
      );
    }
    return NextResponse.json(
      {
        error:
          pgError?.message
            ? `No se pudo registrar la empresa: ${pgError.message}`
            : "No se pudo registrar la empresa. Inténtalo nuevamente.",
      },
      { status: 500 }
    );
  }
}
