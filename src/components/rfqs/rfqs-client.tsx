"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { FileText, Search, Plus, Eye, AlertCircle, DollarSign, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils";
import { RFQ, RFQStatus } from "@/lib/types";

const statusConfig: Record<RFQStatus, { label: string; variant: "default" | "success" | "warning" | "destructive" | "info" }> = {
  open: { label: "Abierta", variant: "warning" },
  quoted: { label: "Cotizada", variant: "info" },
  accepted: { label: "Aceptada", variant: "success" },
  rejected: { label: "Rechazada", variant: "destructive" },
  expired: { label: "Expirada", variant: "destructive" },
};

const priorityConfig: Record<string, { label: string; variant: "default" | "warning" | "destructive" }> = {
  low: { label: "Baja", variant: "default" },
  normal: { label: "Normal", variant: "default" },
  high: { label: "Alta", variant: "warning" },
  urgent: { label: "Urgente", variant: "destructive" },
};

export function RFQsClient({ user, company }: { user: { id: string; email: string }; company: { id: string; name: string; trade_name?: string } | null; role: string }) {
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const pageSize = 10;

  const fetchRFQs = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const supabase = createClient();
      let query = supabase
        .from("rfqs")
        .select("*, items:rfq_items(*), quotes:quotes(*)", { count: "exact" })
        .order("created_at", { ascending: false });

      if (company) {
        query = query.eq("company_id", company.id);
      } else {
        query = query.eq("user_id", user.id);
      }

      if (search) {
        query = query.or(`rfq_number.ilike.%${search}%`);
      }
      if (statusFilter) {
        query = query.eq("status", statusFilter);
      }

      const { data, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1);
      if (error) throw error;

      setRfqs(data || []);
      setTotalPages(Math.ceil((count || 0) / pageSize));
    } catch (error) {
      console.error("Error fetching RFQs:", error);
      setLoadError("No se pudieron cargar las solicitudes. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }, [company, page, search, statusFilter, user.id]);

  useEffect(() => {
    void Promise.resolve().then(fetchRFQs);
  }, [fetchRFQs]);

  if (loading) {
    return (
      <div className="container mx-auto py-8 px-4">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-muted rounded w-1/4" />
          <Card><CardContent className="h-64" /></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Mis Solicitudes de Presupuesto (RFQ)</h1>
          <p className="text-muted-foreground">Gestiona tus solicitudes de cotización</p>
        </div>
        <Button asChild>
          <Link href="/rfqs/new"><Plus className="mr-2 h-4 w-4" /> Nueva RFQ</Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Lista de RFQs</CardTitle>
          <div className="flex items-center gap-4">
            <Input
              placeholder="Buscar por número..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-64"
              leftIcon={<Search className="h-4 w-4" />}
            />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="flex h-10 w-40 items-center px-3 text-sm border border-input bg-background rounded-md"
            >
              <option value="">Todos los estados</option>
              <option value="open">Abierta</option>
              <option value="quoted">Cotizada</option>
              <option value="accepted">Aceptada</option>
              <option value="rejected">Rechazada</option>
              <option value="expired">Expirada</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {loadError ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center" role="alert">
              <AlertCircle className="h-10 w-10 text-destructive" />
              <p className="text-muted-foreground">{loadError}</p>
              <Button variant="outline" onClick={fetchRFQs}>Reintentar</Button>
            </div>
          ) : rfqs.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">
                {company ? "No hay solicitudes de presupuesto" : "No se encontró una empresa asociada"}
              </h3>
              <p className="text-muted-foreground mb-4">
                {company
                  ? "Crea una nueva RFQ para solicitar cotizaciones a proveedores"
                  : "Asocia tu cuenta a una empresa para consultar sus solicitudes de presupuesto."}
              </p>
              {company && (
                <Button asChild>
                  <Link href="/rfqs/new"><Plus className="mr-2 h-4 w-4" /> Crear Primera RFQ</Link>
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>RFQ</TableHead>
                      <TableHead className="hidden md:table-cell">Fecha</TableHead>
                      <TableHead>Prioridad</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="hidden lg:table-cell">Válida hasta</TableHead>
                      <TableHead>Cotizaciones</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rfqs.map((rfq) => (
                      <TableRow key={rfq.id}>
                        <TableCell className="font-mono font-medium">
                          <a href={`/rfqs/${rfq.id}`} className="hover:underline">{rfq.rfq_number}</a>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{formatDate(rfq.created_at)}</TableCell>
                        <TableCell>
                          <Badge variant={priorityConfig[rfq.priority]?.variant || "default"}>
                            {priorityConfig[rfq.priority]?.label || rfq.priority}
                          </Badge>
                        </TableCell>
                        <TableCell>{rfq.items?.length || 0} productos</TableCell>
                        <TableCell>
                          <Badge variant={statusConfig[rfq.status].variant}>
                            {statusConfig[rfq.status].label}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                          {rfq.valid_until ? formatDate(rfq.valid_until) : "Sin límite"}
                        </TableCell>
                        <TableCell>
                          {rfq.quotes && rfq.quotes.length > 0 ? (
                            <Badge variant="info">{rfq.quotes.length} cotización{rfq.quotes.length > 1 ? "es" : ""}</Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon"><ChevronDown className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <a href={`/rfqs/${rfq.id}`}><Eye className="mr-2 h-3 w-3" /> Ver Detalles</a>
                              </DropdownMenuItem>
                              {rfq.status === "open" && (
                                <>
                                  <DropdownMenuItem asChild>
                                    <a href={`/rfqs/${rfq.id}/edit`}><FileText className="mr-2 h-3 w-3" /> Editar</a>
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                </>
                              )}
                              {rfq.quotes && rfq.quotes.length > 0 && (
                                <>
                                  {rfq.quotes.map((quote) => (
                                    <DropdownMenuItem key={quote.id} asChild>
                                      <a href={`/quotes/${quote.id}`}>
                                        <DollarSign className="mr-2 h-3 w-3" /> Ver Cotización {quote.quote_number}
                                      </a>
                                    </DropdownMenuItem>
                                  ))}
                                  <DropdownMenuSeparator />
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-6">
                  <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                    <ChevronDown className="h-4 w-4 rotate-180" />
                  </Button>
                  <span className="px-4 text-sm">Página {page} de {totalPages}</span>
                  <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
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