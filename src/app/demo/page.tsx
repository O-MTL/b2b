import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/layout/header";
import { DemoClient } from "@/components/demo/demo-client";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Demo B2B Wholesale",
  description: "Prueba la plataforma B2B mayorista - Catálogo, RFQ, Cotizaciones y más",
};

async function DemoHeader() {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  const headerUser = authUser
    ? {
        id: authUser.id,
        email: authUser.email ?? "",
        user_metadata: {
          full_name:
            typeof authUser.user_metadata?.full_name === "string"
              ? authUser.user_metadata.full_name
              : undefined,
          avatar_url:
            typeof authUser.user_metadata?.avatar_url === "string"
              ? authUser.user_metadata.avatar_url
              : undefined,
        },
      }
    : null;

  let company: { name: string; trade_name?: string } | null = null;
  let role: string | null = null;

  if (authUser) {
    const { data: companyUser } = await supabase
      .from("company_users")
      .select("company_id, role")
      .eq("user_id", authUser.id)
      .eq("active", true)
      .limit(1)
      .maybeSingle();

    if (companyUser) {
      role = companyUser.role || null;
      const { data: companyData } = await supabase
        .from("companies")
        .select("name, trade_name")
        .eq("id", companyUser.company_id)
        .single();
      if (companyData) {
        company = {
          name: companyData.name,
          trade_name: companyData.trade_name || undefined,
        };
      }
    }
  }

  return <Header user={headerUser} company={company} role={role} />;
}

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-background">
      <Suspense fallback={<div aria-hidden="true" className="h-16 border-b bg-background" />}>
        <DemoHeader />
      </Suspense>
      <main className="flex-1">
        <DemoClient />
      </main>
    </div>
  );
}
