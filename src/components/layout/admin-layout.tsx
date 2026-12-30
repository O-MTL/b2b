"use client";

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Package,
  ShoppingCart,
  FileText,
  DollarSign,
  Tag,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { NotificationsBell } from "@/components/layout/notifications-bell";

const navigation = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Empresas", href: "/admin/companies", icon: Building2 },
  { name: "Productos", href: "/admin/products", icon: Package },
  { name: "Categorías", href: "/admin/categories", icon: Tag },
  { name: "Pedidos", href: "/admin/orders", icon: ShoppingCart },
  { name: "RFQs", href: "/admin/rfqs", icon: FileText },
  { name: "Cotizaciones", href: "/admin/quotes", icon: DollarSign },
  { name: "Listas de Precio", href: "/admin/price-lists", icon: Tag },
  { name: "Precios Personalizados", href: "/admin/custom-prices", icon: DollarSign },
  { name: "Usuarios", href: "/admin/users", icon: Users },
  { name: "Configuración", href: "/admin/settings", icon: Settings },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authState, setAuthState] = useState<"checking" | "authorized" | "unauthorized">("checking");

  useEffect(() => {
    let active = true;
    async function verifyAdmin() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active) return;

        if (!user) {
          router.replace(`/auth/login?redirect=${encodeURIComponent(pathname || "/admin")}`);
          return;
        }

        const response = await fetch("/api/admin/me", { cache: "no-store" });
        if (!active) return;
        setAuthState(response.ok ? "authorized" : "unauthorized");
      } catch {
        if (active) setAuthState("unauthorized");
      }
    }

    void verifyAdmin();
    return () => {
      active = false;
    };
  }, [pathname, router]);

  if (authState === "checking") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-sm text-muted-foreground">Verificando permisos de administrador...</p>
      </div>
    );
  }

  if (authState === "unauthorized") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="max-w-md text-center space-y-4 rounded-lg border bg-card p-8">
          <ShieldAlert className="h-12 w-12 text-destructive mx-auto" />
          <h1 className="text-xl font-bold">Acceso restringido</h1>
          <p className="text-sm text-muted-foreground">
            Necesitas permisos de administrador o gerente para acceder al panel de administración.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button asChild variant="outline">
              <Link href="/catalog">Ir al Catálogo</Link>
            </Button>
            <Button asChild>
              <Link href="/account">Mi Cuenta</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-50 h-screen border-r bg-background transition-all duration-200",
          collapsed ? "w-16" : "w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
        aria-label="Sidebar"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-between border-b px-4">
            {!collapsed && (
              <Link href="/admin" className="flex items-center space-x-2">
                <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                  <Package className="h-5 w-5 text-primary-foreground" />
                </div>
                <span className="font-semibold text-lg">B2B Admin</span>
              </Link>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="h-8 w-8 lg:hidden"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="h-8 w-8 hidden lg:block"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </Button>
          </div>

          <nav className="flex-1 overflow-y-auto p-4 space-y-1" aria-label="Main navigation">
            {navigation.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "flex items-center space-x-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                    collapsed && "justify-center"
                  )}
                  title={collapsed ? item.name : undefined}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                >
                  <item.icon className={cn("h-5 w-5 flex-shrink-0", collapsed && "mx-auto")} aria-hidden="true" />
                  {!collapsed && <span className="truncate">{item.name}</span>}
                </Link>
              );
            })}
          </nav>

          <div className="border-t p-4">
            <Link
              href="/"
              className={cn(
                "flex items-center space-x-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors",
                collapsed && "justify-center"
              )}
              title={collapsed ? "Ver sitio público" : undefined}
              onClick={() => setMobileOpen(false)}
            >
                  <span className="h-5 w-5 flex-shrink-0">🌐</span>
                  {!collapsed && <span className="truncate">Ver Sitio Público</span>}
                </Link>
          </div>
        </div>
      </aside>

      {/* Mobile menu button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label={mobileOpen ? "Close menu" : "Open menu"}
        className="fixed bottom-4 left-4 z-50 lg:hidden rounded-full shadow-lg"
      >
        <span className="h-6 w-6">☰</span>
      </Button>

      {/* Main content */}
      <div className={cn("transition-all duration-200 lg:pl-64", collapsed && "lg:pl-16")}>
        <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between px-4 lg:px-8">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCollapsed(!collapsed)}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="lg:hidden"
              >
                <span className="h-6 w-6">☰</span>
              </Button>
              <h1 className="text-xl font-semibold truncate">
                {navigation.find(n => pathname === n.href || pathname.startsWith(n.href + "/"))?.name || "Admin"}
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <NotificationsBell />
              <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
                Ver sitio público →
              </Link>
            </div>
          </div>
        </header>
        <main className="p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}