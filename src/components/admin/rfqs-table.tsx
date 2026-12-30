"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { FileText, Search, MoreHorizontal, Eye, DollarSign, Clock, AlertTriangle, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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

export function RFQsTable() {
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  const fetchRFQs = useCallback(async () => {
    try {
      const supabase = createClient();
      let query = supabase
        .from("rfqs")
        .select("*, company:companies(name, trade_name, email), items:rfq_items(*), quotes:quotes(*)")
        .order("created_at", { ascending: false });

      if (statusFilter) {
        query = query.eq("status", statusFilter);
      }

      const { data, error } = await query.limit(50);
      if (error) throw error;
      setRfqs(data || []);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error !== null && "message" in error
            ? String((error as { message: unknown }).message)
            : "Error desconocido";
      console.error("Error fetching RFQs:", msg);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void Promise.resolve().then(fetchRFQs);
  }, [fetchRFQs]);

  const handleStatusChange = async (id: string, status: RFQStatus) => {
    try {
      const supabase = createClient();
      const updates: Record<string, unknown> = { status };
      if (status === "quoted") updates.responded_at = new Date().toISOString();

      await supabase.from("rfqs").update(updates).eq("id", id);
      fetchRFQs();
    } catch (error) {
      console.error("Error updating RFQ:", error);
    }
  };

  const filteredRfqs = rfqs.filter((r) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      r.rfq_number.toLowerCase().includes(term) ||
      r.company?.name.toLowerCase().includes(term) ||
      r.company?.trade_name?.toLowerCase().includes(term)
    );
  });

  if (loading) {
    return (
      <Card>
        <CardContent>
          <Table>
            <TableBody>
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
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
        <div className="flex items-center gap-4">
          <Input
            placeholder="Buscar RFQs..."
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
            <option value="open">Abierta</option>
            <option value="quoted">Cotizada</option>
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
                <TableHead>RFQ</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead className="hidden md:table-cell">Fecha</TableHead>
                <TableHead>Prioridad</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Asignado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRfqs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No se encontraron solicitudes de presupuesto</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredRfqs.map((rfq) => (
                  <TableRow key={rfq.id}>
                    <TableCell className="font-mono font-medium">
                      <Link href={`/rfqs/${rfq.id}`} className="hover:underline">
                        {rfq.rfq_number}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{rfq.company?.trade_name || rfq.company?.name}</p>
                        <p className="text-xs text-muted-foreground">{rfq.company?.email}</p>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {formatDate(rfq.created_at)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={priorityConfig[rfq.priority]?.variant || "default"}>
                        {priorityConfig[rfq.priority]?.label || rfq.priority}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">{rfq.items?.length || 0} productos</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusConfig[rfq.status].variant}>
                        {statusConfig[rfq.status].label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {rfq.assigned_to ? (
                        <span className="text-sm">Asignada</span>
                      ) : (
                        <Badge variant="secondary" className="gap-1">
                          <UserPlus className="h-3 w-3" /> Sin asignar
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
                            <Link href={`/rfqs/${rfq.id}`}>
                              <Eye className="mr-2 h-3 w-3" /> Ver Detalles
                            </Link>
                          </DropdownMenuItem>
                          {rfq.status === "open" && (
                            <>
                              <DropdownMenuItem asChild>
                                <Link href={`/rfqs/${rfq.id}#responder`}>
                                  <DollarSign className="mr-2 h-3 w-3" /> Crear Cotización
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                            </>
                          )}
                          {rfq.status === "open" || rfq.status === "quoted" ? (
                            <>
                              <DropdownMenuItem onClick={() => handleStatusChange(rfq.id, "rejected")} className="text-destructive">
                                <AlertTriangle className="mr-2 h-3 w-3" /> Rechazar
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleStatusChange(rfq.id, "expired")} className="text-destructive">
                                <Clock className="mr-2 h-3 w-3" /> Marcar Expirada
                              </DropdownMenuItem>
                            </>
                          ) : null}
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