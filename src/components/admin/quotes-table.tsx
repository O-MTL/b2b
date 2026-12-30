"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  FileText,
  Search,
  MoreHorizontal,
  Eye,
  ExternalLink,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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

export function QuotesTable() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  const fetchQuotes = useCallback(async () => {
    try {
      const supabase = createClient();
      let query = supabase
        .from("quotes")
        .select("*, rfq:rfqs(rfq_number), company:companies(name, trade_name, email), items:quote_items(*)")
        .order("created_at", { ascending: false });

      if (statusFilter) {
        query = query.eq("status", statusFilter);
      }

      const { data, error } = await query.limit(50);
      if (error) throw error;
      setQuotes((data as Quote[]) || []);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error !== null && "message" in error
            ? String((error as { message: unknown }).message)
            : "Error desconocido";
      console.error("Error fetching quotes:", msg);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void Promise.resolve().then(fetchQuotes);
  }, [fetchQuotes]);

  const handleStatusChange = async (id: string, status: string) => {
    try {
      const supabase = createClient();
      const updates: Record<string, unknown> = { status };
      if (status === "accepted") updates.accepted_at = new Date().toISOString();
      if (status === "rejected") updates.rejected_at = new Date().toISOString();

      const { error } = await supabase.from("quotes").update(updates).eq("id", id);
      if (error) throw error;
      toast({
        title: "Cotización actualizada",
        description: `Estado cambiado a ${statusConfig[status]?.label || status}.`,
        variant: "success",
      });
      await fetchQuotes();
    } catch (error) {
      console.error("Error updating quote:", error);
      toast({
        title: "Error",
        description: "No se pudo actualizar la cotización.",
        variant: "destructive",
      });
    }
  };

  const filteredQuotes = quotes.filter((q) => {
    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      q.quote_number.toLowerCase().includes(term) ||
      (q.company?.name?.toLowerCase().includes(term) ?? false) ||
      (q.company?.trade_name?.toLowerCase().includes(term) ?? false) ||
      (q.rfq?.rfq_number?.toLowerCase().includes(term) ?? false)
    );
  });

  if (loading) {
    return (
      <Card>
        <CardContent>
          <Table>
            <TableBody>
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  <div className="animate-pulse flex items-center justify-center gap-2">
                    <div className="h-4 w-8 bg-muted rounded" />
                    <div className="h-4 w-12 bg-muted rounded" />
                    <div className="h-4 w-10 bg-muted rounded" />
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <Input
            placeholder="Buscar cotizaciones..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
            leftIcon={<Search className="h-4 w-4" />}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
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
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cotización</TableHead>
                <TableHead>RFQ</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead className="hidden md:table-cell">Fecha</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Válida hasta</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredQuotes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No se encontraron cotizaciones</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredQuotes.map((quote) => (
                  <TableRow key={quote.id}>
                    <TableCell className="font-mono font-medium">
                      <Link href={`/quotes/${quote.id}`} className="hover:underline">
                        {quote.quote_number}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">
                        {quote.rfq?.rfq_number || "—"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">
                          {quote.company?.trade_name || quote.company?.name || "—"}
                        </p>
                        {quote.company?.email && (
                          <p className="text-xs text-muted-foreground">{quote.company.email}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {formatDate(quote.created_at)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(quote.total_amount, quote.currency)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusConfig[quote.status]?.variant || "default"}>
                        {statusConfig[quote.status]?.label || quote.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(quote.valid_until)}
                      {new Date(quote.valid_until) < new Date() && quote.status !== "accepted" && (
                        <Badge variant="destructive" className="ml-2">
                          Expirada
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/quotes/${quote.id}`}>
                              <Eye className="mr-2 h-3 w-3" /> Ver Detalle
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href="/quotes">
                              <ExternalLink className="mr-2 h-3 w-3" /> Todas las Cotizaciones
                            </Link>
                          </DropdownMenuItem>
                          {quote.status === "sent" && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => handleStatusChange(quote.id, "accepted")}
                              >
                                <CheckCircle className="mr-2 h-3 w-3" /> Marcar Aceptada
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleStatusChange(quote.id, "rejected")}
                                className="text-destructive"
                              >
                                <XCircle className="mr-2 h-3 w-3" /> Marcar Rechazada
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
