"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  Search,
  Eye,
  CheckCircle,
  XCircle,
  ChevronDown,
  ShoppingCart,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Quote } from "@/lib/types";
import { toast } from "@/hooks/use-toast";

const statusConfig: Record<
  string,
  { label: string; variant: "default" | "success" | "warning" | "destructive" | "info" }
> = {
  sent: { label: "Enviada", variant: "warning" },
  viewed: { label: "Vista", variant: "info" },
  accepted: { label: "Aceptada", variant: "success" },
  rejected: { label: "Rechazada", variant: "destructive" },
  expired: { label: "Expirada", variant: "destructive" },
};

export function QuotesClient({
  company,
}: {
  user: { id: string; email: string };
  company: { id: string; name: string; trade_name?: string } | null;
  role: string;
}) {
  const router = useRouter();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(Boolean(company));
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const pageSize = 10;

  const fetchQuotes = useCallback(async () => {
    if (!company) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      let query = supabase
        .from("quotes")
        .select("*, rfq:rfqs(rfq_number), items:quote_items(*)", { count: "exact" })
        .eq("company_id", company.id)
        .order("created_at", { ascending: false });

      if (search.trim()) {
        query = query.ilike("quote_number", `%${search.trim()}%`);
      }
      if (statusFilter) {
        query = query.eq("status", statusFilter);
      }

      const { data, error, count } = await query.range(
        (page - 1) * pageSize,
        page * pageSize - 1
      );
      if (error) throw error;

      setQuotes((data as Quote[]) || []);
      setTotalPages(Math.max(1, Math.ceil((count || 0) / pageSize)));
    } catch (error) {
      console.error("Error fetching quotes:", error);
    } finally {
      setLoading(false);
    }
  }, [company, page, search, statusFilter]);

  useEffect(() => {
    void Promise.resolve().then(fetchQuotes);
  }, [fetchQuotes]);

  const handleAcceptAndCreateOrder = async (quoteId: string) => {
    setProcessingId(quoteId);
    try {
      const response = await fetch(`/api/quotes/${encodeURIComponent(quoteId)}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment_method: "bank_transfer" }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo convertir la cotización en pedido");
      }

      toast({
        title: "Pedido creado",
        description: `Cotización aceptada. Se creó el pedido ${result.order.order_number}.`,
        variant: "success",
      });
      router.push(`/orders/${result.order.id}?created=1`);
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "No se pudo aceptar la cotización.",
        variant: "destructive",
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectQuote = async (quoteId: string) => {
    if (!confirm("¿Rechazar esta cotización?")) return;
    setProcessingId(quoteId);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("quotes")
        .update({ status: "rejected", rejected_at: new Date().toISOString() })
        .eq("id", quoteId);
      if (error) throw error;
      toast({
        title: "Cotización rechazada",
        description: "El estado de la cotización se actualizó a Rechazada.",
      });
      await fetchQuotes();
    } catch (error) {
      console.error("Error rejecting quote:", error);
      toast({
        title: "Error",
        description: "No se pudo rechazar la cotización.",
        variant: "destructive",
      });
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto py-8 px-4">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-muted rounded w-1/4" />
          <Card>
            <CardContent className="h-64" />
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Mis Cotizaciones</h1>
        <p className="text-muted-foreground">Cotizaciones recibidas y listas para aprobar</p>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Lista de Cotizaciones</CardTitle>
          <div className="flex flex-wrap items-center gap-3">
            <Input
              placeholder="Buscar por número..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-64"
              leftIcon={<Search className="h-4 w-4" />}
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="flex h-10 w-40 items-center px-3 text-sm border border-input bg-background rounded-md"
            >
              <option value="">Todos los estados</option>
              <option value="sent">Enviada</option>
              <option value="viewed">Vista</option>
              <option value="accepted">Aceptada</option>
              <option value="rejected">Rechazada</option>
              <option value="expired">Expirada</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {quotes.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">No hay cotizaciones</h3>
              <p className="text-muted-foreground mb-4">
                Cuando un administrador responda tus RFQs, las cotizaciones aparecerán aquí.
              </p>
              <Button asChild variant="outline">
                <Link href="/rfqs">Ver mis RFQs</Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cotización</TableHead>
                      <TableHead>RFQ</TableHead>
                      <TableHead className="hidden md:table-cell">Fecha</TableHead>
                      <TableHead className="hidden md:table-cell">Válida hasta</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {quotes.map((quote) => {
                      const isExpired =
                        new Date(quote.valid_until) < new Date() && quote.status !== "accepted";
                      const canAccept =
                        ["sent", "viewed"].includes(quote.status) && !isExpired;
                      return (
                        <TableRow key={quote.id}>
                          <TableCell className="font-mono font-medium">
                            <Link href={`/quotes/${quote.id}`} className="hover:underline">
                              {quote.quote_number}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Link
                              href={`/rfqs/${quote.rfq_id}`}
                              className="text-sm text-muted-foreground hover:underline"
                            >
                              {quote.rfq?.rfq_number || "Ver RFQ"}
                            </Link>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {formatDate(quote.created_at)}
                          </TableCell>
                          <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                            {formatDate(quote.valid_until)}
                            {isExpired && (
                              <Badge variant="destructive" className="ml-2">
                                Expirada
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {formatCurrency(quote.total_amount, quote.currency)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={statusConfig[quote.status]?.variant || "default"}>
                              {statusConfig[quote.status]?.label || quote.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  disabled={processingId === quote.id}
                                >
                                  <ChevronDown className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem asChild>
                                  <Link href={`/quotes/${quote.id}`}>
                                    <Eye className="mr-2 h-3 w-3" /> Ver Detalles
                                  </Link>
                                </DropdownMenuItem>
                                {canAccept && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      onClick={() => handleAcceptAndCreateOrder(quote.id)}
                                    >
                                      <CheckCircle className="mr-2 h-3 w-3" /> Aceptar y Crear Pedido
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => handleRejectQuote(quote.id)}
                                      className="text-destructive focus:text-destructive"
                                    >
                                      <XCircle className="mr-2 h-3 w-3" /> Rechazar
                                    </DropdownMenuItem>
                                  </>
                                )}
                                {quote.status === "accepted" && (
                                  <DropdownMenuItem asChild>
                                    <Link href="/orders">
                                      <ShoppingCart className="mr-2 h-3 w-3" /> Ver Pedidos
                                    </Link>
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-6">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    <ChevronDown className="h-4 w-4 rotate-180" />
                  </Button>
                  <span className="px-4 text-sm">
                    Página {page} de {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
