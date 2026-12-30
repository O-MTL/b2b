"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Header } from "@/components/layout/header";
import { OrdersClient } from "@/components/orders/orders-client";
import type { Company, UserRole } from "@/lib/types";

type OrdersUser = {
  id: string;
  email: string;
  user_metadata?: { full_name?: string; avatar_url?: string };
};

export default function OrdersPage() {
  const router = useRouter();
  const [user, setUser] = useState<OrdersUser | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [role, setRole] = useState<UserRole>("buyer");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function fetchUserData() {
      try {
        const supabase = createClient();
        const {
          data: { user: authUser },
          error: authError,
        } = await supabase.auth.getUser();
        if (authError) throw authError;

        if (!authUser) {
          router.push("/auth/login?redirect=/orders");
          return;
        }

        if (!active) return;
        setUser({
          id: authUser.id,
          email: authUser.email || "",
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
        } else if (active) {
          setCompany(null);
          setRole("buyer");
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchUserData();
    return () => {
      active = false;
    };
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
        <OrdersClient user={user} company={company} role={role} />
      </main>
    </div>
  );
}
