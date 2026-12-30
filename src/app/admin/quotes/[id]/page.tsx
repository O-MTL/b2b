"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle, XCircle, Eye, ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency, formatDate } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

interface QuoteItem {
  id: string;
  product_id: string;
  variant_id: string | null;
  product: { name: string; sku: string } | null;
  variant: { name: string; sku: string } | null;
  quantity: number;
  unit_price: number;
  line_total: number;
}

interface QuoteData {
  id: string;
  quote_number: string;
  status: string;
  rfq_id: string;
  rfq: { id: string; rfq_number: string; company_id: string } | null;
  company: { id: string; name: string; trade_name?: string | null; email?: string | null };
  items: QuoteItem[];
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  shipping_amount: number;
  total_amount: number;
  currency: string;
  created_at: string;
  valid_until: string;
}

const statusConfig: Record<string, { label: string; variant: string }> = {
  sent: { label: "Enviada", variant: "warning" },
  viewed: { label: "Vista", variant: "info" },
  accepted: { label: "Aceptada", variant: "success" },
  rejected: { label: "Rechazada", variant: "destructive" },
  expired: { label: "Expirada", variant: "destructive" },
};

function AdminQuoteDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [quote, setQuote] = useState<QuoteData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const loadQuote = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/quotes/${encodeURIComponent(id)}`);
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo cargar la cotización");
      }
      setQuote(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar la cotización");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadQuote();
  }, [loadQuote]);

  const handleStatusChange = async (status: string) => {
    setUpdating(true);
    try {
      const response = await fetch(`/api/admin/quotes/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo actualizar la cotización");
      }
      toast({
        title: "Cotización actualizada",
        description: `Estado cambiado a ${statusConfig[status]?.label || status}`,
        variant: "success",
      });
      await loadQuote();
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

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-sm text-muted-foreground">Cargando cotización...</p>
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="min-h-screen bg-background">
        <Card className="max-w-md mx-auto mt-20 px-6">
          <CardHeader>
            <CardTitle>No se encontró la cotización</CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild onClick={() => router.push("/admin/quotes")}>
              <Link href="/admin/quotes">Volver a cotizaciones</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isClosed = ["accepted", "rejected", "expired"].includes(quote.status);

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto max-w-3xl px-4 py-8">
        <div className="flex items-center justify-between gap-2 mb-6">
          <Button asChild variant="ghost">
            <Link href="/admin/quotes">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Volver a cotizaciones
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/quotes/${quote.id}`} target="_blank" rel="noopener noreferrer">
              <Eye className="mr-2 h-4 w-4" />
              Ver como cliente
            </Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Cotización {quote.quote_number}</CardTitle>
            <CardDescription>
              {quote.company.trade_name || quote.company.name} ·{" "}
              {new Date(quote.created_at).toLocaleDateString("es-ES")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Badge variant={statusConfig[quote.status]?.variant || "default"}>
                  {statusConfig[quote.status]?.label || quote.status}
                </Badge>
                {new Date(quote.valid_until) < new Date() && quote.status !== "accepted" && (
                  <Badge variant="destructive">Expirada</Badge>
                )}
              </div>
              <div className="flex items-end gap-2">
                <span className="text-right">
                  <span className="text-xl font-bold">
                    {formatCurrency(quote.total_amount, quote.currency)}
                  </span>
                  <span className="text-sm text-muted-foreground block">
                    RFQ: {quote.rfq?.rfq_number || "—"}
                  </span>
                </span>
              </div>
            </div>

            {!isClosed ? (
              <div className="flex gap-2">
                <Button
                  onClick={() => handleStatusChange("accepted")}
                  disabled={updating}
                  variant="success"
                >
                  <CheckCircle className="mr-2 h-4 w-4" /> Marcar Aceptada
                </Button>
                <Button
                  onClick={() => handleStatusChange("rejected")}
                  disabled={updating}
                  variant="destructive"
                >
                  <XCircle className="mr-2 h-4 w-4" /> Marcar Rechazada
                </Button>
              </div>
            ) : (
              <Badge variant="secondary">Estado cerrado</Badge>
            )}

            <Separator />

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left pb-3 font-medium text-muted-foreground">
                      Producto / SKU
                    </th>
                    <th className="text-center pb-3 font-medium text-muted-foreground">Cant.</th>
                    <th className="text-right pb-3 font-medium text-muted-foreground">Precio Unit.</th>
                    <th className="text-right pb-3 font-medium text-muted-foreground">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {quote.items.map((item) => (
                    <tr key={item.id} className="border-b">
                      <td className="py-3">
                        <div>
                          <p className="font-medium">
                            {item.product?.name || "Producto"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            SKU {item.product?.sku || ""}{item.variant?.sku ? ` · {item.variant.sku}` : ""}
                          </p>
                        </div>
                      </td>
                      <td className="text-center py-3">{item.quantity}</td>
                      <td className="text-right py-3">
                        {formatCurrency(item.unit_price, quote.currency)}
                      </td>
                      <td className="text-right py-3 font-medium">
                        {formatCurrency(item.line_total, quote.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end space-x-2">
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatCurrency(quote.subtotal, quote.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Descuento</span>
                  <span>- {formatCurrency(quote.discount_amount, quote.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Envío</span>
                  <span>{formatCurrency(quote.shipping_amount, quote.currency)}</span>
                </div>
              </div>
              <div className="border-t pt-2 space-y-1 font-bold">
                <div className="flex justify-between text-lg">
                  <span>Total</span>
                  <span>{formatCurrency(quote.total_amount, quote.currency)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="mt-8 flex justify-end">
          <Button asChild variant="outline">
            <Link href="/admin/quotes">Volver al listado</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function AdminQuoteDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-sm text-muted-foreground">Cargando cotización...</p>
        </div>
      }
    >
      <AdminQuoteDetailContent />
    </Suspense>
  );
}