"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  ShoppingCart,
  User,
  LogOut,
  Building2,
  Briefcase,
  ChevronDown,
  LayoutDashboard,
  ShieldCheck,
  Plus,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useCart } from "@/hooks/use-cart";
import { NotificationsBell } from "@/components/layout/notifications-bell";

type HeaderUser = {
  id: string;
  email: string;
  user_metadata?: { full_name?: string; avatar_url?: string };
};

interface HeaderProps {
  user?: HeaderUser | null;
  company?: {
    name: string;
    trade_name?: string;
  } | null;
  role?: string | null;
  cartCount?: number;
  authLoading?: boolean;
}

export function Header({ user, company, cartCount, authLoading = false }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [clientUser, setClientUser] = useState<HeaderUser | null>(null);
  const [authResolved, setAuthResolved] = useState(Boolean(user));
  const [platformAdminUserId, setPlatformAdminUserId] = useState<string | null>(null);
  const { getItemCount } = useCart();

  useEffect(() => {
    if (user) return;
    let active = true;
    const supabase = createClient();
    void supabase.auth
      .getUser()
      .then(({ data: { user: authUser } }) => {
        if (!active) return;
        if (authUser) {
          setClientUser({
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
        } else {
          setClientUser(null);
        }
      })
      .catch(() => {
        if (active) setClientUser(null);
      })
      .finally(() => {
        if (active) setAuthResolved(true);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const resolvedUser = user ?? clientUser;
  const isAuthChecking = authLoading || (!resolvedUser && !authResolved);

  useEffect(() => {
    const userId = resolvedUser?.id;
    if (!userId) return;
    let active = true;
    void fetch("/api/admin/me", { cache: "no-store" })
      .then((res) => {
        if (active) setPlatformAdminUserId(res.ok ? userId : null);
      })
      .catch(() => {
        if (active) setPlatformAdminUserId(null);
      });
    return () => {
      active = false;
    };
  }, [resolvedUser?.id]);

  const liveCartCount = getItemCount();
  const resolvedCartCount =
    typeof cartCount === "number" && cartCount > 0 ? cartCount : liveCartCount;

  const navigation = [
    { name: "Catálogo", href: "/catalog" },
    { name: "Productos", href: "/products" },
    { name: "RFQ", href: "/rfqs" },
    { name: "Pedidos", href: "/orders" },
  ];

  const adminNavigation = [
    { name: "Dashboard Admin", href: "/admin" },
    { name: "Nuevo Producto", href: "/admin/products/new" },
    { name: "Productos", href: "/admin/products" },
    { name: "Categorías", href: "/admin/categories" },
    { name: "Empresas", href: "/admin/companies" },
    { name: "Pedidos", href: "/admin/orders" },
    { name: "RFQs", href: "/admin/rfqs" },
    { name: "Cotizaciones", href: "/admin/quotes" },
    { name: "Listas de Precio", href: "/admin/price-lists" },
    { name: "Precios Personalizados", href: "/admin/custom-prices" },
  ];

  const isAdmin = Boolean(resolvedUser?.id && platformAdminUserId === resolvedUser.id);

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <nav
        className="mx-auto flex max-w-7xl items-center justify-between p-4 lg:px-8"
        aria-label="Global"
      >
        <div className="flex lg:flex-1">
          <Link href="/" className="-m-1.5 flex items-center gap-2">
            <Building2 className="h-8 w-8 text-primary" aria-hidden="true" />
            <span className="font-semibold text-base hidden sm:inline">B2B Wholesale</span>
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          {resolvedUser && <NotificationsBell />}
          <Link href="/cart" className="relative">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Carrito (${resolvedCartCount} items)`}
            >
              <ShoppingCart className="h-5 w-5" />
              {resolvedCartCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-medium text-white">
                  {resolvedCartCount > 99 ? "99+" : resolvedCartCount}
                </span>
              )}
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </Button>
        </div>

        <div
          className={cn(
            "hidden lg:flex lg:items-center lg:space-x-6",
            mobileMenuOpen && "lg:hidden"
          )}
        >
          {navigation.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "text-sm font-medium transition-colors hover:text-primary",
                pathname === item.href ? "text-primary" : "text-muted-foreground"
              )}
            >
              {item.name}
            </Link>
          ))}

          {isAdmin && (
            <>
              <Separator orientation="vertical" className="h-6" />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="text-sm font-medium">
                    <ShieldCheck className="mr-1.5 h-4 w-4 text-primary" />
                    Admin <ChevronDown className="ml-1 h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  {adminNavigation.map((item) => (
                    <DropdownMenuItem key={item.name} asChild>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex w-full items-center",
                          pathname === item.href ? "text-primary font-medium" : ""
                        )}
                      >
                        {item.name}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>

        <div className="hidden lg:flex lg:items-center lg:space-x-3 lg:ml-6">
          {company && (
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-muted">
              <Briefcase className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium truncate max-w-[150px]">
                {company.trade_name || company.name}
              </span>
            </div>
          )}

          {resolvedUser && <NotificationsBell />}

          <Link href="/cart" className="relative">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Carrito (${resolvedCartCount} items)`}
            >
              <ShoppingCart className="h-5 w-5" />
              {resolvedCartCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-medium text-white">
                  {resolvedCartCount > 99 ? "99+" : resolvedCartCount}
                </span>
              )}
            </Button>
          </Link>

          {isAuthChecking ? (
            <div className="flex items-center space-x-2" aria-label="Verificando sesión">
              <div className="h-9 w-9 rounded-full bg-muted animate-pulse" />
            </div>
          ) : resolvedUser ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={resolvedUser.user_metadata?.avatar_url} alt="" />
                    <AvatarFallback>
                      {resolvedUser.user_metadata?.full_name?.charAt(0).toUpperCase() ||
                        resolvedUser.email?.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuItem className="flex items-center space-x-2 px-2 py-1">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={resolvedUser.user_metadata?.avatar_url} alt="" />
                    <AvatarFallback>
                      {resolvedUser.user_metadata?.full_name?.charAt(0).toUpperCase() ||
                        resolvedUser.email?.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-medium truncate">
                      {resolvedUser.user_metadata?.full_name || "Usuario"}
                    </span>
                    <span className="text-xs text-muted-foreground truncate">{resolvedUser.email}</span>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/dashboard" className="flex w-full items-center">
                    <LayoutDashboard className="mr-2 h-4 w-4" />
                    Mi Panel
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/account" className="flex w-full items-center">
                    <User className="mr-2 h-4 w-4" />
                    Mi Cuenta
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/orders" className="flex w-full items-center">
                    <ShoppingCart className="mr-2 h-4 w-4" />
                    Mis Pedidos
                  </Link>
                </DropdownMenuItem>
                {isAdmin && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/admin" className="flex w-full items-center">
                        <ShieldCheck className="mr-2 h-4 w-4" />
                        Panel Admin
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/admin/products/new" className="flex w-full items-center">
                        <Plus className="mr-2 h-4 w-4" />
                        Agregar Producto
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    const supabase = createClient();
                    await supabase.auth.signOut();
                    router.push("/auth/login");
                    router.refresh();
                  }}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Cerrar Sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center space-x-2">
              <Link href="/auth/login">
                <Button variant="ghost" size="sm">
                  Iniciar Sesión
                </Button>
              </Link>
              <Link href="/auth/register">
                <Button size="sm">Registrarse</Button>
              </Link>
            </div>
          )}
        </div>
      </nav>

      {mobileMenuOpen && (
        <div className="lg:hidden border-t bg-background p-4">
          <div className="flex flex-col space-y-2">
            {navigation.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "px-3 py-2 rounded-md text-sm font-medium",
                  pathname === item.href
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent"
                )}
                onClick={() => setMobileMenuOpen(false)}
              >
                {item.name}
              </Link>
            ))}
            {isAuthChecking ? (
              <>
                <Separator className="my-2" />
                <div className="px-3 py-2 space-y-2" aria-label="Verificando sesión">
                  <div className="h-4 w-28 rounded bg-muted animate-pulse" />
                  <div className="h-4 w-24 rounded bg-muted animate-pulse" />
                </div>
              </>
            ) : resolvedUser ? (
              <>
                <Separator className="my-2" />
                <Link
                  href="/dashboard"
                  className="px-3 py-2 rounded-md text-sm text-muted-foreground hover:bg-accent"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Mi Panel
                </Link>
                <Link
                  href="/account"
                  className="px-3 py-2 rounded-md text-sm text-muted-foreground hover:bg-accent"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Mi Cuenta
                </Link>
              </>
            ) : (
              <>
                <Separator className="my-2" />
                <Link
                  href="/auth/login"
                  className="px-3 py-2 rounded-md text-sm font-medium text-primary hover:bg-accent"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Iniciar Sesión
                </Link>
                <Link
                  href="/auth/register"
                  className="px-3 py-2 rounded-md text-sm font-medium text-primary hover:bg-accent"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Registrarse
                </Link>
              </>
            )}
            {isAdmin && (
              <>
                <Separator className="my-2" />
                <div className="px-3 py-2 text-sm font-medium text-muted-foreground">Admin</div>
                {adminNavigation.map((item) => (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={cn(
                      "px-3 py-2 rounded-md text-sm",
                      pathname === item.href
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-accent"
                    )}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {item.name}
                  </Link>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
