"use client";

import { useState, useCallback } from "react";
import { Building2, Search, MoreHorizontal, Trash2, Mail } from "lucide-react";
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
import { formatCurrency } from "@/lib/utils";
import type { Company, CompanyStatus } from "@/lib/types";
import { toast } from "@/hooks/use-toast";

const statusConfig: Record<
  CompanyStatus,
  { label: string; variant: "default" | "success" | "warning" | "destructive" | "info" }
> = {
  pending: { label: "Pendiente", variant: "warning" },
  active: { label: "Activa", variant: "success" },
  suspended: { label: "Suspendida", variant: "destructive" },
  rejected: { label: "Rechazada", variant: "destructive" },
};

interface CompaniesTableClientProps {
  companies: Company[];
}

export function CompaniesTableClient({ companies: initialCompanies }: CompaniesTableClientProps) {
  const [companies, setCompanies] = useState<Company[]>(initialCompanies);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  const refreshCompanies = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("companies")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      setCompanies((data as Company[]) || []);
    } catch (error) {
      console.error("Error fetching companies:", error);
    }
  }, []);

  const handleStatusChange = async (id: string, status: CompanyStatus) => {
    try {
      const supabase = createClient();
      const { error } = await supabase.from("companies").update({ status }).eq("id", id);
      if (error) throw error;
      toast({
        title: "Estado actualizado",
        description: `La empresa ahora está ${statusConfig[status].label.toLowerCase()}.`,
        variant: "success",
      });
      await refreshCompanies();
    } catch (error) {
      console.error("Error updating company:", error);
      toast({
        title: "Error",
        description: "No se pudo actualizar el estado de la empresa.",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar esta empresa? Esta acción no se puede deshacer.")) return;
    try {
      const supabase = createClient();
      const { error } = await supabase.from("companies").delete().eq("id", id);
      if (error) throw error;
      toast({
        title: "Empresa eliminada",
        description: "La empresa fue eliminada correctamente.",
      });
      await refreshCompanies();
    } catch (error) {
      console.error("Error deleting company:", error);
      toast({
        title: "Error",
        description: "No se pudo eliminar la empresa.",
        variant: "destructive",
      });
    }
  };

  const filteredCompanies = companies.filter((c) => {
    if (statusFilter && c.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      c.name.toLowerCase().includes(term) ||
      (c.trade_name?.toLowerCase().includes(term) ?? false) ||
      c.tax_id.toLowerCase().includes(term) ||
      c.email.toLowerCase().includes(term)
    );
  });

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Input
            placeholder="Buscar empresas..."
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
            <option value="active">Activas</option>
            <option value="pending">Pendientes</option>
            <option value="suspended">Suspendidas</option>
            <option value="rejected">Rechazadas</option>
          </select>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Empresa</TableHead>
                <TableHead>Contacto</TableHead>
                <TableHead className="hidden md:table-cell">RFC/NIF</TableHead>
                <TableHead className="hidden lg:table-cell">Estado</TableHead>
                <TableHead className="hidden lg:table-cell">Límite Crédito</TableHead>
                <TableHead className="hidden xl:table-cell">Plazo Pago</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCompanies.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    <Building2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No se encontraron empresas</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredCompanies.map((company) => {
                  const statusInfo = statusConfig[company.status] || statusConfig.pending;
                  return (
                    <TableRow key={company.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{company.trade_name || company.name}</p>
                          <p className="text-sm text-muted-foreground">{company.name}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-sm">
                          <Mail className="h-3 w-3 text-muted-foreground" />
                          <span>{company.email}</span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell font-mono text-sm">
                        {company.tax_id}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {formatCurrency(company.credit_limit, company.currency)}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">
                        {company.payment_terms_days} días
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() =>
                                handleStatusChange(
                                  company.id,
                                  company.status === "active" ? "suspended" : "active"
                                )
                              }
                            >
                              {company.status === "active" ? "Suspender" : "Activar"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleDelete(company.id)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-3 w-3" /> Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
