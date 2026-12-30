"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileText, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

interface RFQ {
  id: string;
  rfq_number: string;
  company: { trade_name?: string; name?: string; email?: string } | null;
  created_at: string;
  items: Array<{ id: string }>;
  status: string;
}

const statusBadges: Record<string, { variant: "default" | "success" | "warning" | "destructive" | "info" }> = {
  open: { variant: "warning" },
  quoted: { variant: "info" },
  accepted: { variant: "success" },
  rejected: { variant: "destructive" },
  expired: { variant: "destructive" },
};

export function RecentRFQs() {
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRFQs = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/recent-rfqs");
      if (res.ok) {
        const json = await res.json();
        setRfqs(json.data || []);
      }
    } catch (error) {
      console.error("Error fetching RFQs:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(fetchRFQs);
  }, [fetchRFQs]);

  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>RFQs Recientes</CardTitle>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/rfqs">Ver todos <ExternalLink className="ml-1 h-3 w-3" /></Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex-1 space-y-1">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </div>
                <div className="h-4 bg-muted rounded w-20" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>RFQs Recientes</CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/admin/rfqs">Ver todos <ExternalLink className="ml-1 h-3 w-3" /></Link>
        </Button>
      </CardHeader>
      <CardContent>
        {rfqs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No hay solicitudes de presupuesto</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>RFQ</TableHead>
                  <TableHead>Empresa</TableHead>
                  <TableHead className="hidden md:table-cell">Fecha</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rfqs.map((rfq) => (
                  <TableRow key={rfq.id}>
                    <TableCell className="font-mono font-medium">
                      <Link href={`/admin/rfqs/${rfq.id}`} className="hover:underline">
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
                      <span className="text-sm text-muted-foreground">{rfq.items?.length || 0} productos</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadges[rfq.status]?.variant || "default"}>
                        {rfq.status}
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
  );
}