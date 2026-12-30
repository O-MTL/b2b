"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Header } from "@/components/layout/header";
import { QuotesClient } from "@/components/quotes/quotes-client";
import { useRouter } from "next/navigation";

export default function QuotesPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [company, setCompany] = useState<any>(null);
  const [role, setRole] = useState("buyer");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserData();
  }, []);

  const fetchUserData = async () => {
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        router.push("/auth/login?redirect=/quotes");
        return;
      }

      setUser(user);

      const { data: companyUser } = await supabase
        .from("company_users")
        .select("company_id, role, company:companies(*)")
        .eq("user_id", user.id)
        .eq("active", true)
        .single();

      setCompany(companyUser?.company || null);
      setRole(companyUser?.role || "buyer");
    } catch (error) {
      console.error("Error fetching user data:", error);
    } finally {
      setLoading(false);
    }
  };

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
      <Header user={user} company={company} cartCount={0} />
      <main className="flex-1">
        <QuotesClient user={user} company={company} role={role} />
      </main>
    </div>
  );
}