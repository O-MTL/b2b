"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, FileText, XCircle } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency, formatDate } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import type { Company, Quote, UserRole } from "@/lib/types";

type PageUser = {
  id: string;
  email: string;
  user_metadata?: { full_name?: string; avatar_url?: string };
};

function QuoteDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [user, setUser] = useState<PageUser | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        router.push(`/auth/login?redirect=${encodeURIComponent(`/quotes/${id}`)}`);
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

      const { data: quoteData, error: quoteError } = await supabase
        .from("quotes")
        .select(
          "*, rfq:rfqs(rfq_number), company:companies(name, trade_name), items:quote_items(*, product:products(name, sku))"
        )
        .eq("id", id)
        .single();

      if (quoteError) throw quoteError;
      setQuote(quoteData as Quote);
    } catch (error) {
      console.error("Error loading quote:", error);
      setQuote(null);
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  const handleAccept = async () => {
    if (!quote) return;
    setSubmitting(true);
    try {
      const response = await fetch(`/api/quotes/${encodeURIComponent(quote.id)}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment_method: "bank_transfer" }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo aceptar la cotización");
      }
      toast({
        title: "Cotización aceptada",
        description: `Pedido ${result.order.order_number} generado correctamente.`,
        variant: "success",
      });
      router.push(`/orders/${result.order.id}?created=1`);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo aceptar la cotización",
        variant: "destructive",
      });
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!quote || !confirm("¿Rechazar esta cotización?")) return;
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("quotes")
        .update({ status: "rejected", rejected_at: new Date().toISOString() })
        .eq("id", quote.id);
      if (error) throw error;
      toast({ title: "Cotización rechazada" });
      await loadData();
    } catch (error) {
      console.error("Error rejecting quote:", error);
      toast({
        title: "Error",
        description: "No se pudo rechazar la cotización.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header user={user} company={company} role={role} />
        <main className="container mx-auto max-w-3xl px-4 py-12 text-center">
          Cargando cotización...
        </main>
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="min-h-screen bg-background">
        <Header user={user} company={company} role={role} />
        <main className="container mx-auto max-w-3xl px-4 py-12 space-y-4">
          <p className="text-destructive">No se encontró la cotización.</p>
          <Button asChild variant="outline">
            <Link href="/quotes">Volver a cotizaciones</Link>
          </Button>
        </main>
      </div>
    );
  }

  const isExpired = new Date(quote.valid_until) < new Date() && quote.status !== "accepted";
  const canRespond = ["sent", "viewed"].includes(quote.status) && !isExpired;

  return (
    <div className="min-h-screen bg-background">
      <Header user={user} company={company} role={role} />
      <main className="container mx-auto max-w-3xl space-y-6 px-4 py-8">
        <Button asChild variant="ghost" className="-ml-3">
          <Link href="/quotes">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a cotizaciones
          </Link>
        </Button>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  {quote.quote_number}
                </CardTitle>
                <CardDescription className="mt-1">
                  {quote.company?.trade_name || quote.company?.name} · RFQ:{" "}
                  {quote.rfq?.rfq_number || "—"} · Válida hasta {formatDate(quote.valid_until)}
                </CardDescription>
              </div>
              <Badge variant={quote.status === "accepted" ? "success" : isExpired ? "destructive" : "warning"}>
                {isExpired ? "Expirada" : quote.status}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-3">
              {(quote.items || []).map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-4 rounded-lg border p-3"
                >
                  <div>
                    <p className="font-medium">{item.product?.name || item.product_id}</p>
                    <p className="text-sm text-muted-foreground">
                      SKU: {item.product?.sku || "—"} · Cantidad: {item.quantity} ·{" "}
                      {formatCurrency(item.unit_price, quote.currency)} c/u
                    </p>
                  </div>
                  <p className="font-medium">{formatCurrency(item.line_total, quote.currency)}</p>
                </div>
              ))}
            </div>

            <Separator />

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(quote.subtotal, quote.currency)}</span>
              </div>
              {Number(quote.discount_amount) > 0 && (
                <div className="flex justify-between text-green-700">
                  <span>Descuento</span>
                  <span>-{formatCurrency(quote.discount_amount, quote.currency)}</span>
                </div>
              )}
              {Number(quote.shipping_amount) > 0 && (
                <div className="flex justify-between">
                  <span>Envío</span>
                  <span>{formatCurrency(quote.shipping_amount, quote.currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold pt-2 border-t">
                <span>Total</span>
                <span>{formatCurrency(quote.total_amount, quote.currency)}</span>
              </div>
            </div>

            {quote.notes && (
              <div className="rounded-lg bg-muted/40 p-3 text-sm">
                <p className="font-medium mb-1">Notas</p>
                <p className="text-muted-foreground">{quote.notes}</p>
              </div>
            )}

            {canRespond && (
              <div className="flex flex-wrap gap-3 pt-2">
                <Button onClick={handleAccept} loading={submitting} className="flex-1">
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Aceptar y Crear Pedido
                </Button>
                <Button
                  variant="outline"
                  onClick={handleReject}
                  disabled={submitting}
                  className="text-destructive hover:text-destructive"
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Rechazar
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default function QuoteDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-sm text-muted-foreground">Cargando cotización...</p>
        </div>
      }
    >
      <QuoteDetailContent />
    </Suspense>
  );
}
