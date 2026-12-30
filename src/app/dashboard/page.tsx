"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Header } from "@/components/layout/header";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { useRouter } from "next/navigation";
import { Company } from "@/lib/types";

interface DashboardUser {
  id: string;
  email: string;
  user_metadata?: { full_name?: string; avatar_url?: string };
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [role, setRole] = useState("buyer");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUserData() {
      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;

        if (!user) {
          router.push("/auth/login?redirect=/dashboard");
          return;
        }

        setUser({
          id: user.id,
          email: user.email ?? "",
          user_metadata: {
            full_name: typeof user.user_metadata?.full_name === "string"
              ? user.user_metadata.full_name
              : undefined,
            avatar_url: typeof user.user_metadata?.avatar_url === "string"
              ? user.user_metadata.avatar_url
              : undefined,
          },
        });

        const { data: companyUser, error: companyUserError } = await supabase
          .from("company_users")
          .select("company_id, role")
          .eq("user_id", user.id)
          .eq("active", true)
          .limit(1)
          .maybeSingle();

        if (companyUserError) throw companyUserError;

        if (companyUser) {
          const { data: company, error: companyError } = await supabase
            .from("companies")
            .select("*")
            .eq("id", companyUser.company_id)
            .single();
          if (companyError) throw companyError;
          setCompany(company);
        } else {
          setCompany(null);
        }
        setRole(companyUser?.role || "buyer");
      } catch (error) {
        const msg =
          error instanceof Error
            ? error.message
            : typeof error === "object" && error !== null && "message" in error
              ? String((error as { message: unknown }).message)
              : String(error);
        console.warn("Error fetching dashboard user data:", msg);
      } finally {
        setLoading(false);
      }
    }

    void loadUserData();
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse flex items-center justify-center gap-2">
          <div className="h-8 w-8 bg-muted rounded" />
          <div className="h-8 w-12 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header user={user} company={company} role={role} />
      <main className="flex-1">
        <DashboardClient company={company} role={role} />
      </main>
    </div>
  );
}