"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Header } from "@/components/layout/header";
import { CatalogClient } from "@/components/catalog/catalog-client";
import type { Company, UserRole } from "@/lib/types";

type CatalogUser = {
  id: string;
  email: string;
  user_metadata?: { full_name?: string; avatar_url?: string };
};

export default function CatalogPage() {
  const [user, setUser] = useState<CatalogUser | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function fetchUserData() {
      try {
        const supabase = createClient();
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();

        if (!active) return;

        if (!authUser) {
          setUser(null);
          setCompany(null);
          setRole(null);
          return;
        }

        setUser({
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
        });

        const { data: companyUser, error: membershipError } = await supabase
          .from("company_users")
          .select("company_id, role")
          .eq("user_id", authUser.id)
          .eq("active", true)
          .limit(1)
          .maybeSingle();

        if (membershipError) throw membershipError;

        if (companyUser) {
          const { data: companyData, error: companyError } = await supabase
            .from("companies")
            .select("*")
            .eq("id", companyUser.company_id)
            .single();

          if (companyError) throw companyError;
          if (!active) return;
          setCompany(companyData as Company);
          setRole((companyUser.role as UserRole) || "buyer");
        } else {
          if (!active) return;
          setCompany(null);
          setRole(null);
        }
      } catch (error) {
        const msg =
          error instanceof Error
            ? error.message
            : typeof error === "object" && error !== null && "message" in error
              ? String((error as { message: unknown }).message)
              : String(error);
        console.warn("Error fetching catalog user data:", msg);
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchUserData();

    return () => {
      active = false;
    };
  }, []);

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

  return (
    <div className="min-h-screen bg-background">
      <Header user={user} company={company} role={role} />
      <main className="flex-1">
        <CatalogClient
          user={user}
          company={company}
          role={role}
          onCompanyCreated={(createdCompany, assignedRole) => {
            setCompany(createdCompany);
            setRole(assignedRole);
          }}
        />
      </main>
    </div>
  );
}
