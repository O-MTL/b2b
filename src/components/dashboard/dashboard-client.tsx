"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Package, ShoppingCart, FileText, DollarSign, TrendingUp, AlertTriangle, ExternalLink, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency, formatDate } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Order, RFQ, Quote, Company } from "@/lib/types";

interface DashboardClientProps {
  company: Company | null;
  role: string;
}

export function DashboardClient({ company, role }: DashboardClientProps) {
  const [stats, setStats] = useState({
    totalOrders: 0,
    pendingOrders: 0,
    pendingRFQs: 0,
    pendingQuotes: 0,
    totalSpent: 0,
  });
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [recentRFQs, setRecentRFQs] = useState<RFQ[]>([]);
  const [recentQuotes, setRecentQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(Boolean(company));
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!company) return;
    const companyId = company.id;

    async function fetchDashboardData() {
      const supabase = createClient();

      try {
        const [
          totalOrdersResult,
          pendingOrdersResult,
          pendingRFQsResult,
          pendingQuotesResult,
          ordersResult,
          rfqsResult,
          quotesResult,
        ] = await Promise.all([
          supabase.from("orders").select("*", { count: "exact", head: true }).eq("company_id", companyId),
          supabase.from("orders").select("*", { count: "exact", head: true }).eq("company_id", companyId).in("status", ["draft", "pending_approval"]),
          supabase.from("rfqs").select("*", { count: "exact", head: true }).eq("company_id", companyId).eq("status", "open"),
          supabase.from("quotes").select("*", { count: "exact", head: true }).eq("company_id", companyId).in("status", ["sent", "viewed"]),
          supabase.from("orders").select("*, items:order_items(*)").eq("company_id", companyId).order("ordered_at", { ascending: false }).limit(5),
          supabase.from("rfqs").select("*, items:rfq_items(*)").eq("company_id", companyId).order("created_at", { ascending: false }).limit(5),
          supabase.from("quotes").select("*, rfq:rfqs(rfq_number)").eq("company_id", companyId).order("created_at", { ascending: false }).limit(5),
        ]);

        const queryError = [
          totalOrdersResult,
          pendingOrdersResult,
          pendingRFQsResult,
          pendingQuotesResult,
          ordersResult,
          rfqsResult,
          quotesResult,
        ].find((result) => result.error)?.error;
        if (queryError) throw queryError;

        const orders = ordersResult.data || [];
        const rfqs = rfqsResult.data || [];
        const quotes = quotesResult.data || [];
        const orderIds = orders.map((order) => order.id);
        let payments: Array<{ amount: number }> = [];
        if (orderIds.length > 0) {
          const { data: paymentsData, error: paymentsError } = await supabase
            .from("payments")
            .select("amount")
            .eq("status", "paid")
            .in("order_id", orderIds);
          if (paymentsError) throw paymentsError;
          payments = paymentsData || [];
        }

        setStats({
          totalOrders: totalOrdersResult.count || 0,
          pendingOrders: pendingOrdersResult.count || 0,
          pendingRFQs: pendingRFQsResult.count || 0,
          pendingQuotes: pendingQuotesResult.count || 0,
          totalSpent: payments?.reduce((sum, p) => sum + p.amount, 0) || 0,
        });

        setRecentOrders(orders);
        setRecentRFQs(rfqs);
        setRecentQuotes(quotes);
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    }

    void fetchDashboardData();
  }, [company]);

  const statusConfig: Record<string, { variant: "default" | "success" | "warning" | "destructive" | "info" }> = {
    draft: { variant: "default" },
    pending_approval: { variant: "warning" },
    approved: { variant: "info" },
    processing: { variant: "default" },
    shipped: { variant: "info" },
    delivered: { variant: "success" },
    cancelled: { variant: "destructive" },
    refunded: { variant: "destructive" },
    open: { variant: "warning" },
    quoted: { variant: "info" },
    accepted: { variant: "success" },
    rejected: { variant: "destructive" },
    expired: { variant: "destructive" },
    sent: { variant: "warning" },
    viewed: { variant: "info" },
  };

  if (loading) {
    return (
      <div className="container mx-auto py-8 px-4">
        <div className="animate-pulse space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Card key={i}><CardContent className="h-20"><div className="h-4 bg-muted rounded w-1/2 mb-2" /><div className="h-8 bg-muted rounded w-1/4" /></CardContent></Card>
            ))}
          </div>
          <Card><CardContent className="h-64" /></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Panel de Control</h1>
        <p className="text-muted-foreground">
          {company?.trade_name || company?.name} · {role}
        </p>
      </div>

      {loadError && (
        <p role="alert" className="mb-6 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          No se pudieron cargar los datos del panel. Verifica la conexión a la base de datos e inténtalo nuevamente.
        </p>
      )}

      {!company && (
        <p role="status" className="mb-6 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm">
          Tu usuario todavía no tiene una empresa asociada. Contacta al administrador para completar la configuración de tu cuenta.
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pedidos Totales</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalOrders}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pendientes</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">{stats.pendingOrders}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">RFQs Abiertas</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingRFQs}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Cotizaciones</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingQuotes}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Gastado</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.totalSpent)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Pedidos Recientes</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/orders">Ver todos <ExternalLink className="ml-1 h-3 w-3" /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <ShoppingCart className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No hay pedidos aún</p>
                <Button asChild className="mt-4">
                  <a href="/catalog"><Plus className="mr-2 h-4 w-4" /> Explorar Catálogo</a>
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pedido</TableHead>
                      <TableHead className="hidden md:table-cell">Fecha</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentOrders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-mono font-medium">
                          <a href={`/orders/${order.id}`} className="hover:underline">{order.order_number}</a>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{formatDate(order.ordered_at)}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(order.total_amount, order.currency)}</TableCell>
                        <TableCell>
                          <Badge variant={statusConfig[order.status]?.variant || "default"}>
                            {order.status.replace("_", " ")}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>RFQs Recientes</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <a href="/rfqs">Ver todos <ExternalLink className="ml-1 h-3 w-3" /></a>
            </Button>
          </CardHeader>
          <CardContent>
            {recentRFQs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No hay solicitudes de presupuesto</p>
                <Button asChild className="mt-4">
                  <a href="/rfqs/new"><Plus className="mr-2 h-4 w-4" /> Nueva RFQ</a>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {recentRFQs.map((rfq) => (
                  <div key={rfq.id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <a href={`/rfqs/${rfq.id}`} className="font-mono font-medium hover:underline">{rfq.rfq_number}</a>
                      <p className="text-xs text-muted-foreground">{rfq.items?.length || 0} items</p>
                    </div>
                    <Badge variant={statusConfig[rfq.status]?.variant || "default"}>{rfq.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Cotizaciones Pendientes</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <a href="/quotes">Ver todos <ExternalLink className="ml-1 h-3 w-3" /></a>
            </Button>
          </CardHeader>
          <CardContent>
            {recentQuotes.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <DollarSign className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No hay cotizaciones pendientes</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentQuotes.map((quote) => (
                  <div key={quote.id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <a href={`/quotes/${quote.id}`} className="font-mono font-medium hover:underline">{quote.quote_number}</a>
                      <p className="text-xs text-muted-foreground">RFQ: {quote.rfq?.rfq_number}</p>
                    </div>
                    <Badge variant={statusConfig[quote.status]?.variant || "default"}>{quote.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Acciones Rápidas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full justify-start" asChild><Link href="/catalog"><Package className="mr-2 h-4 w-4" /> Explorar Catálogo</Link></Button>
            <Button className="w-full justify-start" variant="outline" asChild><Link href="/rfqs/new"><FileText className="mr-2 h-4 w-4" /> Nueva Solicitud (RFQ)</Link></Button>
            <Button className="w-full justify-start" variant="outline" asChild><Link href="/cart"><ShoppingCart className="mr-2 h-4 w-4" /> Ir al Carrito</Link></Button>
            <Button className="w-full justify-start" variant="outline" asChild><Link href="/account"><AlertTriangle className="mr-2 h-4 w-4" /> Mi Cuenta</Link></Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Información de la Empresa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {company ? (
              <>
                <p className="font-medium">{company.trade_name || company.name}</p>
                <p className="text-sm text-muted-foreground">{company.name}</p>
                <p className="text-sm text-muted-foreground">{company.email}</p>
                <Badge variant={company.status === "active" ? "success" : "warning"}>
                  {company.status}
                </Badge>
              </>
            ) : (
              <p className="text-muted-foreground">No hay empresa asociada</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}