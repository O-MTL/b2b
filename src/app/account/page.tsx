"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Header } from "@/components/layout/header";
import {
  AccountClient,
  type AccountUser,
  type NotificationPreferences,
} from "@/components/account/account-client";
import type { Company, UserRole } from "@/lib/types";

function parseNotificationPreferences(
  raw: unknown
): Partial<NotificationPreferences> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const prefs = raw as Record<string, unknown>;
  return {
    orderEmail: typeof prefs.orderEmail === "boolean" ? prefs.orderEmail : undefined,
    rfqEmail: typeof prefs.rfqEmail === "boolean" ? prefs.rfqEmail : undefined,
    quoteEmail: typeof prefs.quoteEmail === "boolean" ? prefs.quoteEmail : undefined,
    lowStockEmail: typeof prefs.lowStockEmail === "boolean" ? prefs.lowStockEmail : undefined,
    weeklyReport: typeof prefs.weeklyReport === "boolean" ? prefs.weeklyReport : undefined,
    smsNotifications:
      typeof prefs.smsNotifications === "boolean" ? prefs.smsNotifications : undefined,
  };
}

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<AccountUser | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [role, setRole] = useState<UserRole>("buyer");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadUserData() {
      try {
        const supabase = createClient();
        const {
          data: { user: authUser },
          error: authError,
        } = await supabase.auth.getUser();
        if (authError) throw authError;

        if (!authUser) {
          router.push("/auth/login?redirect=/account");
          return;
        }

        const metadata = authUser.user_metadata ?? {};
        const providers = Array.isArray(authUser.app_metadata?.providers)
          ? authUser.app_metadata.providers.filter(
              (provider): provider is string => typeof provider === "string"
            )
          : typeof authUser.app_metadata?.provider === "string"
            ? [authUser.app_metadata.provider]
            : [];

        const mappedUser: AccountUser = {
          id: authUser.id,
          email: authUser.email ?? "",
          phone: authUser.phone ?? undefined,
          created_at: authUser.created_at,
          last_sign_in_at: authUser.last_sign_in_at ?? undefined,
          providers,
          user_metadata: {
            full_name:
              typeof metadata.full_name === "string" ? metadata.full_name : undefined,
            avatar_url:
              typeof metadata.avatar_url === "string" ? metadata.avatar_url : undefined,
            phone: typeof metadata.phone === "string" ? metadata.phone : undefined,
            notification_preferences: parseNotificationPreferences(
              metadata.notification_preferences
            ),
          },
        };

        if (!active) return;
        setUser(mappedUser);

        const { data: companyUser, error: companyUserError } = await supabase
          .from("company_users")
          .select("company_id, role")
          .eq("user_id", authUser.id)
          .eq("active", true)
          .maybeSingle();

        if (companyUserError) throw companyUserError;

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
          setRole("buyer");
        }
      } catch (error) {
        console.error("Error fetching account data:", error);
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadUserData();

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
        <AccountClient
          user={user}
          company={company}
          role={role}
          loadError={loadError}
          onUserUpdated={setUser}
          onCompanyUpdated={setCompany}
        />
      </main>
    </div>
  );
}
