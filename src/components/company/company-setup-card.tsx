"use client";

import { useState } from "react";
import { Building2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import type { Company, UserRole } from "@/lib/types";

interface CompanySetupCardProps {
  defaultEmail?: string;
  title?: string;
  description?: string;
  compact?: boolean;
  onSuccess?: (company: Company, role: UserRole) => void;
}

export function CompanySetupCard({
  defaultEmail = "",
  title = "Configura tu Empresa",
  description = "Registra tu empresa para administrar productos del catálogo y realizar pedidos en el carrito.",
  compact = false,
  onSuccess,
}: CompanySetupCardProps) {
  const [name, setName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [phone, setPhone] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("MX");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !taxId.trim() || !email.trim()) {
      setError("Razón social, RFC/NIF/CUIT y email son obligatorios.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/company/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          trade_name: name.trim(),
          tax_id: taxId.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          billing_address: {
            street: street.trim(),
            city: city.trim(),
            state: state.trim(),
            postal_code: postalCode.trim(),
            country,
          },
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo registrar la empresa");
      }

      toast({
        title: "Empresa configurada",
        description: `${result.company.trade_name || result.company.name} ya está activa en tu cuenta.`,
        variant: "success",
      });

      onSuccess?.(result.company as Company, (result.role as UserRole) || "admin");
    } catch (err) {
      const message = err instanceof Error ? err.message : "No se pudo registrar la empresa";
      setError(message);
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader className={compact ? "pb-3" : undefined}>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Building2 className="h-5 w-5 text-primary" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className={compact ? "space-y-3" : "grid gap-4 md:grid-cols-2"}>
            <div className="space-y-1.5">
              <Label htmlFor="setup-company-name">Nombre / Razón Social</Label>
              <Input
                id="setup-company-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mi Empresa SA de CV"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="setup-company-tax">RFC / NIF / CUIT</Label>
              <Input
                id="setup-company-tax"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="XAXX010101000"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="setup-company-email">Email de la Empresa</Label>
              <Input
                id="setup-company-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="compras@empresa.com"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="setup-company-phone">Teléfono (opcional)</Label>
              <Input
                id="setup-company-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+52 55 0000 0000"
              />
            </div>
          </div>

          {!compact && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="setup-company-street">Dirección (Calle y Número)</Label>
                <Input
                  id="setup-company-street"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Av. Reforma 123"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-company-city">Ciudad</Label>
                <Input
                  id="setup-company-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-company-state">Estado / Provincia</Label>
                <Input
                  id="setup-company-state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-company-postal">Código Postal</Label>
                <Input
                  id="setup-company-postal"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-company-country">País</Label>
                <select
                  id="setup-company-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="flex h-10 w-full items-center rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="MX">México</option>
                  <option value="US">Estados Unidos</option>
                  <option value="CO">Colombia</option>
                  <option value="PE">Perú</option>
                  <option value="AR">Argentina</option>
                  <option value="CL">Chile</option>
                  <option value="ES">España</option>
                </select>
              </div>
            </div>
          )}

          <Button type="submit" className="w-full" loading={submitting}>
            Guardar y Activar Empresa
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
