"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle, XCircle, DollarSign, FileText, Eye, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatCurrency, formatDate } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

interface RFQItem {
  id: string;
  rfq_item_id: string | null;
  product_name: string;
  product_sku: string;
  variant_name: string | null;
  sku: string;
  quantity: number;
  attributes: Record<string, string>;
  lead_time_days: number | null;
  notes: string | null;
  variant_attributes: Record<string, string>;
}

interface RFQData {
  id: string;
  rfq_number: string;
  status: RFQStatus;
  priority: string;
  currency: string;
  shipping_address: Record<string, unknown>;
  notes?: string | null;
  valid_until: string;
  expires_at: string;
  company: { id: string; name: string; trade_name?: string | null; email?: string | null };
  company_users: Array<{ user_id: string; role: UserRole }>;
  items: RFQItem[];
  quotes: { id: string; quote_number: string; status: string }[];
  variantsMap: Map<string, { name: string; sku: string }>;
}

const statusConfig: Record<RFQStatus, { label: string; variant: string }> = {
  open: { label: "Abierta", variant: "warning" },
  quoted: { label: "Cotizada", variant: "info" },
  accepted: { label: "Aceptada", variant: "success" },
  rejected: { label: "Rechazada", variant: "destructive" },
  expired: { label: "Expirada", variant: "destructive" },
};

function AdminRFQDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [rfq, setRfq] = useState<RFQData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const loadRFQ = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/rfqs/${encodeURIComponent(id)}`);
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo cargar la RFQ");
      }
      setRfq(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar la RFQ");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadRFQ();
  }, [loadRFQ]);

  const handleStatusChange = async (status: RFQStatus) => {
    setUpdating(true);
    try {
      const response = await fetch(`/api/admin/rfqs/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo actualizar la RFQ");
      }
      toast({
        title: "RFQ actualizada",
        description: `Estado cambiado a ${statusConfig[status]?.label || status}`,
        variant: "success",
      });
      await loadRFQ();
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "No se pudo actualizar",
        variant: "destructive",
      });
    } finally {
      setUpdating(false);
    }
  };

  const handleCreateQuote = async () => {
    if (!rfq) return;
    setUpdating(true);
    try {
      const response = await fetch("/api/admin/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rfq_id: rfq.id,
          items: rfq.items.map((item) => ({
            rfq_item_id: item.rfq_item_id,
            product_id: item.product_id,
            variant_id: item.variant_id || null,
            quantity: item.quantity,
            unit_price: item.attributes?.["price"] || 0,
            lead_time_days: item.lead_time_days,
            notes: item.notes,
          })),
          valid_until: rfq.valid_until,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo crear la cotización");
      }
      toast({
        title: "Cotización creada",
        description: `Cotización ${result.data?.quote_number} generada desde la RFQ`,
        variant: "success",
      });
      await loadRFQ();
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "No se pudo crear la cotización",
        variant: "destructive",
      });
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-sm text-muted-foreground">Cargando RFQ...</p>
      </div>
    );
  }

  if (!rfq) {
    return (
      <div className="min-h-screen bg-background">
        <Card className="max-w-md mx-auto mt-20 px-6">
          <CardHeader>
            <CardTitle>No se encontró la RFQ</CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild onClick={() => router.push("/admin/rfqs")}>
              <Link href="/admin/rfqs">Volver a RFQs</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isClosed = ["accepted", "rejected", "expired"].includes(rfq.status);

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto max-w-3xl px-4 py-8">
        <div className="flex items-center justify-between gap-2 mb-6">
          <Button asChild variant="ghost">
            <Link href="/admin/rfqs">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Volver a RFQs
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/rfqs/${rfq.id}`} target="_blank" rel="noopener noreferrer">
              <Eye className="mr-2 h-4 w-4" />
              Ver como cliente
            </Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>RFQ {rfq.rfq_number}</CardTitle>
            <CardDescription>
              {rfq.company?.trade_name || rfq.company.name} ·{" "}
              {new Date(rfq.created_at).toLocaleDateString("es-ES")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}
            {!isClosed && (
              <div className="flex gap-2">
                <Button
                  onClick={() => handleStatusChange("rejected")}
                  disabled={updating}
                  variant="destructive"
                >
                  <XCircle className="mr-2 h-4 w-4" /> Rechazar
                </Button>
                <Button
                  onClick={() => handleStatusChange("expired")}
                  disabled={updating}
                  variant="destructive"
                >
                  <Clock className="mr-2 h-4 w-4" /> Marcar Expirada
                </Button>
                <Button onClick={() => handleCreateQuote()} disabled={updating}>
                  <DollarSign className="mr-2 h-4 w-4" /> Crear Cotización
                </Button>
              </div>
            )}
            {isClosed && (
              <Badge variant="secondary">Estado cerrado</Badge>
            )}

            <Separator />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="font-medium mb-1">Empresa</p>
                <p className="text-lg font-medium">{rfq.company?.trade_name || rfq.company.name}</p>
                <p className="text-sm text-muted-foreground">{rfq.company?.email || ""}</p>
              </div>
              <div>
                <p className="font-medium mb-1">Fecha de creación</p>
                <p className="text-sm text-muted-foreground">
                  {formatDate(rfq.created_at)}
                </p>
                <p className="text-sm text-muted-foreground">
                  Vence: {new Date(rfq.valid_until).toLocaleDateString("es-ES")}
                </p>
              </div>
            </div>

            <Separator />

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left pb-3 font-medium text-muted-foreground">
                      Producto / SKU
                    </th>
                    <th className="text-center pb-3 font-medium text-muted-foreground">Cant.</th>
                    <th className="text-right pb-3 font-medium text-muted-foreground">Precio</th>
                    <th className="text-right pb-3 font-medium text-muted-foreground">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {rfq.items.map((item) => (
                    <tr key={item.id} className="border-b">
                      <td className="py-3">
                        <div>
                          <p className="font-medium">{item.product_name}</p>
                          <p className="text-xs text-muted-foreground">
                            SKU {item.product_sku}
                          </p>
                          {item.variant_name && (
                            <p className="text-xs text-muted-foreground">
                              Variante: {item.variant_name}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="text-center py-3">{item.quantity}</td>
                      <td className="text-right py-3">
                        {formatCurrency(
                          parseFloat(item.attributes?.["price"] || "0"),
                          rfq.currency
                        )}
                      </td>
                      <td className="text-right py-3 font-medium">
                        {formatCurrency(
                          parseFloat(item.attributes?.["price"] || "0") * item.quantity,
                          rfq.currency
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {rfq.quotes.length > 0 && (
              <>
                <Separator />
                <div>
                  <p className="font-medium mb-1">Cotizaciones generadas</p>
                  <div className="text-sm text-muted-foreground">
                    {rfq.quotes.map((q) => (
                      <div key={q.id} className="flex items-center justify-between py-2 border-b">
                        <span>{q.quote_number}</span>
                        <Badge variant={statusConfig[q.status]?.variant || "default"}>
                          {statusConfig[q.status]?.label || q.status}
                        </Badge>
                        {q.total_amount && (
                          <span>{formatCurrency(q.total_amount, rfq.currency)}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            <Separator />

            <div className="grid gap-4 sm:grid-cols-2 text-sm">
              <div>
                <p className="font-medium mb-1">Prioridad</p>
                <p className="text-sm text-muted-foreground">
                  {rfq.priority}
                </p>
              </div>
              <div>
                <p className="font-medium mb-1">Fecha límite</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(rfq.valid_until).toLocaleDateString("es-ES")}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="mt-8 flex justify-end">
          <Button asChild variant="outline">
            <Link href="/admin/rfqs">Volver al listado</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function AdminRFQDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-sm text-muted-foreground">Cargando RFQ...</p>
        </div>
      }
    >
      <AdminRFQDetailContent />
    </Suspense>
  );
}