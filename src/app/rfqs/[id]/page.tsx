"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, FileText, Send } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency, formatDate } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import type { Company, RFQ, UserRole } from "@/lib/types";

type PageUser = {
  id: string;
  email: string;
  user_metadata?: { full_name?: string; avatar_url?: string };
};

function RFQDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [user, setUser] = useState<PageUser | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [rfq, setRfq] = useState<RFQ | null>(null);
  const [loading, setLoading] = useState(true);

  // Admin quote creation form state
  const [itemPrices, setItemPrices] = useState<Record<string, string>>({});
  const [shippingAmount, setShippingAmount] = useState("0");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [quoteNotes, setQuoteNotes] = useState("");
  const [submittingQuote, setSubmittingQuote] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        router.push(`/auth/login?redirect=${encodeURIComponent(`/rfqs/${id}`)}`);
        return;
      }

      setUser({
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

      const { data: membership } = await supabase
        .from("company_users")
        .select("company_id, role")
        .eq("user_id", authUser.id)
        .eq("active", true)
        .limit(1)
        .maybeSingle();

      if (membership) {
        setRole((membership.role as UserRole) || "buyer");
        const { data: companyData } = await supabase
          .from("companies")
          .select("*")
          .eq("id", membership.company_id)
          .single();
        if (companyData) setCompany(companyData as Company);
      }

      const { data: rfqData, error: rfqError } = await supabase
        .from("rfqs")
        .select(
          "*, company:companies(name, trade_name, email), items:rfq_items(*, product:products(id, name, sku, base_price)), quotes:quotes(*)"
        )
        .eq("id", id)
        .single();

      if (rfqError) throw rfqError;
      const loadedRfq = rfqData as RFQ;
      setRfq(loadedRfq);

      const initialPrices: Record<string, string> = {};
      for (const item of loadedRfq.items || []) {
        initialPrices[item.id] = String(
          item.quoted_price ?? item.target_price ?? item.product?.base_price ?? 0
        );
      }
      setItemPrices(initialPrices);
    } catch (error) {
      console.error("Error loading RFQ:", error);
      setRfq(null);
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  const isAdmin = role === "admin" || role === "manager";

  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfq || !rfq.items?.length) return;

    setSubmittingQuote(true);
    try {
      const response = await fetch("/api/admin/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rfq_id: rfq.id,
          valid_until: validUntil,
          shipping_amount: Number(shippingAmount) || 0,
          discount_amount: Number(discountAmount) || 0,
          notes: quoteNotes.trim() || undefined,
          items: rfq.items.map((item) => ({
            rfq_item_id: item.id,
            product_id: item.product_id,
            variant_id: item.variant_id || null,
            quantity: item.quantity,
            unit_price: Number(itemPrices[item.id] || 0),
          })),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo crear la cotización");
      }

      toast({
        title: "Cotización enviada",
        description: `Se generó la cotización ${result.data.quote_number}.`,
        variant: "success",
      });
      await loadData();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo crear la cotización",
        variant: "destructive",
      });
    } finally {
      setSubmittingQuote(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header user={user} company={company} role={role} />
        <main className="container mx-auto max-w-4xl px-4 py-12 text-center">
          Cargando solicitud...
        </main>
      </div>
    );
  }

  if (!rfq) {
    return (
      <div className="min-h-screen bg-background">
        <Header user={user} company={company} role={role} />
        <main className="container mx-auto max-w-4xl px-4 py-12 space-y-4">
          <p className="text-destructive">No se encontró la solicitud de presupuesto.</p>
          <Button asChild variant="outline">
            <Link href="/rfqs">Volver a RFQs</Link>
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header user={user} company={company} role={role} />
      <main className="container mx-auto max-w-4xl space-y-6 px-4 py-8">
        <Button asChild variant="ghost" className="-ml-3">
          <Link href="/rfqs">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a RFQs
          </Link>
        </Button>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  {rfq.rfq_number}
                </CardTitle>
                <CardDescription className="mt-1">
                  {rfq.company?.trade_name || rfq.company?.name} · Creada el{" "}
                  {formatDate(rfq.created_at)}
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Badge variant="secondary">Prioridad: {rfq.priority}</Badge>
                <Badge variant={rfq.status === "accepted" ? "success" : "warning"}>
                  {rfq.status}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <h3 className="font-medium">Productos solicitados</h3>
              {(rfq.items || []).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4"
                >
                  <div>
                    <p className="font-medium">{item.product?.name || item.product_id}</p>
                    <p className="text-sm text-muted-foreground">
                      SKU: {item.product?.sku || "—"} · Cantidad: {item.quantity}
                    </p>
                    {item.notes && (
                      <p className="text-xs text-muted-foreground mt-1">Nota: {item.notes}</p>
                    )}
                  </div>
                  <div className="text-right text-sm">
                    {item.target_price !== undefined && item.target_price !== null && (
                      <p className="text-muted-foreground">
                        Precio objetivo: {formatCurrency(item.target_price, rfq.currency)}
                      </p>
                    )}
                    {item.quoted_price !== undefined && item.quoted_price !== null && (
                      <p className="font-semibold text-primary">
                        Cotizado: {formatCurrency(item.quoted_price, rfq.currency)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {rfq.notes && (
              <>
                <Separator />
                <div className="text-sm">
                  <p className="font-medium">Notas del cliente</p>
                  <p className="text-muted-foreground mt-1">{rfq.notes}</p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {rfq.quotes && rfq.quotes.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Cotizaciones generadas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {rfq.quotes.map((quote) => (
                <div
                  key={quote.id}
                  className="flex items-center justify-between rounded-lg border p-4"
                >
                  <div>
                    <p className="font-mono font-medium">{quote.quote_number}</p>
                    <p className="text-sm text-muted-foreground">
                      Total: {formatCurrency(quote.total_amount, quote.currency)} · Válida hasta{" "}
                      {formatDate(quote.valid_until)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={quote.status === "accepted" ? "success" : "warning"}>
                      {quote.status}
                    </Badge>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/quotes/${quote.id}`}>Ver Cotización</Link>
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {isAdmin && rfq.status !== "accepted" && rfq.status !== "rejected" && (
          <Card id="responder">
            <CardHeader>
              <CardTitle>Responder RFQ (Crear Cotización)</CardTitle>
              <CardDescription>
                Define el precio unitario por producto y envía la cotización al cliente
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateQuote} className="space-y-4">
                <div className="space-y-3">
                  {(rfq.items || []).map((item) => (
                    <div
                      key={item.id}
                      className="grid gap-3 sm:grid-cols-3 items-center rounded-lg border p-3"
                    >
                      <div className="sm:col-span-2">
                        <p className="font-medium text-sm">{item.product?.name}</p>
                        <p className="text-xs text-muted-foreground">
                          Cantidad: {item.quantity} · Base:{" "}
                          {formatCurrency(item.product?.base_price || 0, rfq.currency)}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`price-${item.id}`} className="text-xs">
                          Precio Unitario ({rfq.currency})
                        </Label>
                        <Input
                          id={`price-${item.id}`}
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={itemPrices[item.id] ?? ""}
                          onChange={(e) =>
                            setItemPrices((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="quote-valid-until">Válida hasta</Label>
                    <Input
                      id="quote-valid-until"
                      type="date"
                      required
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="quote-shipping">Envío ({rfq.currency})</Label>
                    <Input
                      id="quote-shipping"
                      type="number"
                      min="0"
                      step="0.01"
                      value={shippingAmount}
                      onChange={(e) => setShippingAmount(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="quote-discount">Descuento ({rfq.currency})</Label>
                    <Input
                      id="quote-discount"
                      type="number"
                      min="0"
                      step="0.01"
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="quote-notes">Notas / Condiciones (opcional)</Label>
                  <textarea
                    id="quote-notes"
                    value={quoteNotes}
                    onChange={(e) => setQuoteNotes(e.target.value)}
                    rows={3}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    placeholder="Tiempo de entrega, condiciones de pago, observaciones..."
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" loading={submittingQuote}>
                    <Send className="mr-2 h-4 w-4" />
                    Enviar Cotización
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

export default function RFQDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-sm text-muted-foreground">Cargando RFQ...</p>
        </div>
      }
    >
      <RFQDetailContent />
    </Suspense>
  );
}
