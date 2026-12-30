"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, Mail, Lock, User, Eye, EyeOff, AlertCircle, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { GitHubSignIn } from "@/components/auth/github-sign-in";
import { createClient } from "@/lib/supabase/client";

interface FormData {
  fullName: string;
  companyName: string;
  taxId: string;
  email: string;
  password: string;
  confirmPassword: string;
  terms: boolean;
}

export default function RegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState<FormData>({
    fullName: "",
    companyName: "",
    taxId: "",
    email: "",
    password: "",
    confirmPassword: "",
    terms: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? e.target.checked : value,
    }));
    if (error) setError("");
  };

  const validateForm = (): string | null => {
    if (!formData.fullName.trim()) return "Nombre completo es requerido";
    if (!formData.companyName.trim()) return "Nombre de empresa es requerido";
    if (!formData.taxId.trim()) return "RFC/NIF/CUIT es requerido";
    if (!formData.email.trim()) return "Email es requerido";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) return "Email inválido";
    if (formData.password.length < 8) return "La contraseña debe tener al menos 8 caracteres";
    if (formData.password !== formData.confirmPassword) return "Las contraseñas no coinciden";
    if (!formData.terms) return "Debes aceptar los términos y condiciones";
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            full_name: formData.fullName,
            pending_company_name: formData.companyName,
            pending_company_tax_id: formData.taxId,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      if (data.session) {
        const setupResponse = await fetch("/api/company/setup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.companyName,
            trade_name: formData.companyName,
            tax_id: formData.taxId,
            email: formData.email,
          }),
        });

        if (!setupResponse.ok) {
          const setupResult = await setupResponse.json().catch(() => ({}));
          console.error("Company setup error:", setupResult.error);
        } else {
          router.push("/catalog");
          router.refresh();
          return;
        }
      }

      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo crear la cuenta. Inténtalo nuevamente."
      );
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/50 px-4 py-12">
        <Card className="w-full max-w-md text-center">
          <CardContent className="py-8">
            <div className="mx-auto mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
              <CheckCircle className="h-8 w-8 text-success" />
            </div>
            <h2 className="text-2xl font-bold mb-2">¡Cuenta Creada!</h2>
            <p className="text-muted-foreground mb-6">
              Hemos enviado un email de confirmación a <strong>{formData.email}</strong>.
              Verifica tu bandeja de entrada para activar tu cuenta.
            </p>
            <Link href="/auth/login">
              <Button>Ir a Iniciar Sesión</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/50 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary">
            <Building2 className="h-7 w-7 text-primary-foreground" />
          </div>
          <CardTitle className="text-2xl">Crear Cuenta B2B</CardTitle>
          <CardDescription>
            Registra tu empresa para acceder a precios mayoristas
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div
              className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <GoogleSignIn
              redirectTo="/catalog"
              mode="signup"
              enableOneTap={false}
              disabled={loading}
              onError={setError}
            />
            <GitHubSignIn
              redirectTo="/catalog"
              mode="signup"
              disabled={loading}
              onError={setError}
            />
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <Separator />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">O registrarse con email</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Nombre Completo</Label>
              <Input
                id="fullName"
                name="fullName"
                type="text"
                placeholder="Juan Pérez"
                value={formData.fullName}
                onChange={handleChange}
                required
                autoComplete="name"
                leftIcon={<User className="h-4 w-4" />}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="companyName">Nombre de Empresa</Label>
              <Input
                id="companyName"
                name="companyName"
                type="text"
                placeholder="Empresa SA de CV"
                value={formData.companyName}
                onChange={handleChange}
                required
                autoComplete="organization"
                leftIcon={<Building2 className="h-4 w-4" />}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="taxId">RFC / NIF / CUIT</Label>
              <Input
                id="taxId"
                name="taxId"
                type="text"
                placeholder="XAXX010101000"
                value={formData.taxId}
                onChange={handleChange}
                required
                leftIcon={<Mail className="h-4 w-4" />}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email Corporativo</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="juan@empresa.com"
                value={formData.email}
                onChange={handleChange}
                required
                autoComplete="email"
                leftIcon={<Mail className="h-4 w-4" />}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                required
                autoComplete="new-password"
                minLength={8}
                leftIcon={<Lock className="h-4 w-4" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmar Contraseña</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
                autoComplete="new-password"
                leftIcon={<Lock className="h-4 w-4" />}
              />
            </div>

            <Label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                name="terms"
                checked={formData.terms}
                onChange={handleChange}
                className="mt-1 rounded border-input"
              />
              <span className="text-sm text-muted-foreground">
                Acepto los{" "}
                <Link href="/terms" className="text-primary hover:underline">
                  Términos y Condiciones
                </Link>{" "}
                y la{" "}
                <Link href="/privacy" className="text-primary hover:underline">
                  Política de Privacidad
                </Link>
              </span>
            </Label>

            <Button type="submit" className="w-full" size="lg" loading={loading}>
              Crear Cuenta
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            ¿Ya tienes cuenta?{" "}
            <Link href="/auth/login" className="text-primary hover:underline font-medium">
              Inicia Sesión
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
