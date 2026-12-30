"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  MapPin,
  Monitor,
  Pencil,
  Plus,
  Save,
  Shield,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { AvatarEditorDialog } from "@/components/account/avatar-editor-dialog";
import { CompanySetupCard } from "@/components/company/company-setup-card";
import { toast } from "@/hooks/use-toast";
import { createClient } from "@/lib/supabase/client";
import type { Address, Company, CompanyStatus, UserRole } from "@/lib/types";
import { formatCurrency, formatDate, formatDateTime, getInitials } from "@/lib/utils";

export interface NotificationPreferences {
  orderEmail: boolean;
  rfqEmail: boolean;
  quoteEmail: boolean;
  lowStockEmail: boolean;
  weeklyReport: boolean;
  smsNotifications: boolean;
}

export interface AccountUser {
  id: string;
  email: string;
  phone?: string;
  created_at?: string;
  last_sign_in_at?: string;
  providers: string[];
  user_metadata?: {
    full_name?: string;
    avatar_url?: string;
    phone?: string;
    notification_preferences?: Partial<NotificationPreferences>;
  };
}

interface AccountClientProps {
  user: AccountUser;
  company: Company | null;
  role: UserRole;
  loadError?: boolean;
  onUserUpdated?: (user: AccountUser) => void;
  onCompanyUpdated?: (company: Company) => void;
}

interface EnrolledTotpFactor {
  id: string;
  friendly_name?: string;
  status: string;
  created_at?: string;
}

interface PendingMfaEnrollment {
  factorId: string;
  qrCode: string;
  secret: string;
}

const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  orderEmail: true,
  rfqEmail: true,
  quoteEmail: true,
  lowStockEmail: false,
  weeklyReport: false,
  smsNotifications: false,
};

const EMPTY_ADDRESS: Address = {
  name: "",
  street: "",
  street2: "",
  city: "",
  state: "",
  postal_code: "",
  country: "MX",
  phone: "",
};

const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrador",
  manager: "Gerente",
  sales_rep: "Representante de Ventas",
  buyer: "Comprador",
  viewer: "Solo Lectura",
};

const COMPANY_STATUS_CONFIG: Record<
  CompanyStatus,
  { label: string; variant: "success" | "warning" | "destructive" }
> = {
  active: { label: "Activa", variant: "success" },
  pending: { label: "Pendiente", variant: "warning" },
  suspended: { label: "Suspendida", variant: "destructive" },
  rejected: { label: "Rechazada", variant: "destructive" },
};

const COUNTRY_OPTIONS = [
  { value: "MX", label: "México" },
  { value: "US", label: "Estados Unidos" },
  { value: "CO", label: "Colombia" },
  { value: "PE", label: "Perú" },
  { value: "AR", label: "Argentina" },
  { value: "CL", label: "Chile" },
  { value: "ES", label: "España" },
];

function detectClientEnvironment(): string {
  if (typeof navigator === "undefined") return "Navegador actual";
  const ua = navigator.userAgent;

  let browser = "Navegador";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("Chrome/") && !ua.includes("Edg/")) browser = "Chrome";
  else if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Safari/") && !ua.includes("Chrome/")) browser = "Safari";

  let os = "tu dispositivo";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac OS")) os = "macOS";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Linux")) os = "Linux";

  return `${browser} en ${os}`;
}

function subscribeNoop() {
  return () => {};
}

function getClientEnvironmentSnapshot(): string {
  return detectClientEnvironment();
}

function getServerEnvironmentSnapshot(): string {
  return "Navegador actual";
}

function buildCompanyFormState(company: Company | null) {
  return {
    name: company?.name || "",
    tradeName: company?.trade_name || "",
    email: company?.email || "",
    phone: company?.phone || "",
    taxId: company?.tax_id || "",
    website: company?.website || "",
    billingAddress: {
      ...EMPTY_ADDRESS,
      ...(company?.billing_address || {}),
      country: company?.billing_address?.country || "US",
    },
    shippingAddresses: Array.isArray(company?.shipping_addresses)
      ? company.shipping_addresses
      : [],
  };
}

export function AccountClient({
  user,
  company,
  role,
  loadError = false,
  onUserUpdated,
  onCompanyUpdated,
}: AccountClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"profile" | "company" | "security" | "notifications">(
    "profile"
  );

  // Per-action loading states
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingCompany, setSavingCompany] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signingOutOthers, setSigningOutOthers] = useState(false);

  // Profile state
  const [profile, setProfile] = useState({
    fullName: user.user_metadata?.full_name || "",
    email: user.email,
    phone: user.user_metadata?.phone || user.phone || "",
    avatarUrl: user.user_metadata?.avatar_url || "",
  });
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarDialogOpen, setAvatarDialogOpen] = useState(false);
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null);

  // Company state
  const [companyInfo, setCompanyInfo] = useState(() => buildCompanyFormState(company));
  const [newShippingAddress, setNewShippingAddress] = useState<Address>({ ...EMPTY_ADDRESS });
  const [showAddShipping, setShowAddShipping] = useState(false);

  // Security state
  const [password, setPassword] = useState({
    current: "",
    new: "",
    confirm: "",
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const clientEnv = useSyncExternalStore(
    subscribeNoop,
    getClientEnvironmentSnapshot,
    getServerEnvironmentSnapshot
  );

  // MFA (2FA) state
  const [mfaFactors, setMfaFactors] = useState<EnrolledTotpFactor[]>([]);
  const [loadingMfa, setLoadingMfa] = useState(false);
  const [enrollingMfa, setEnrollingMfa] = useState(false);
  const [verifyingMfa, setVerifyingMfa] = useState(false);
  const [removingFactorId, setRemovingFactorId] = useState<string | null>(null);
  const [mfaDialogOpen, setMfaDialogOpen] = useState(false);
  const [pendingEnrollment, setPendingEnrollment] = useState<PendingMfaEnrollment | null>(null);
  const [mfaCode, setMfaCode] = useState("");

  // Notifications state
  const [notifications, setNotifications] = useState<NotificationPreferences>({
    ...DEFAULT_NOTIFICATIONS,
    ...(user.user_metadata?.notification_preferences || {}),
  });

  const canEditCompany = role === "admin" || role === "manager";
  const hasEmailProvider = useMemo(
    () => user.providers.length === 0 || user.providers.includes("email"),
    [user.providers]
  );

  useEffect(() => {
    if (activeTab !== "security") return;
    let mounted = true;

    async function loadFactors() {
      setLoadingMfa(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.mfa.listFactors();
        if (error) throw error;
        if (mounted) {
          setMfaFactors(
            (data?.totp || []).filter((factor) => factor.status === "verified")
          );
        }
      } catch (error) {
        console.error("Error listing MFA factors:", error);
      } finally {
        if (mounted) setLoadingMfa(false);
      }
    }

    void loadFactors();
    return () => {
      mounted = false;
    };
  }, [activeTab]);

  const displayName = user.user_metadata?.full_name || profile.fullName || "Sin nombre";
  const avatarInitials = user.user_metadata?.full_name
    ? getInitials(user.user_metadata.full_name)
    : user.email?.charAt(0).toUpperCase() || "U";

  const updateProfile = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmedName = profile.fullName.trim();
    const trimmedPhone = profile.phone.trim();

    if (!trimmedName) {
      toast({
        title: "Nombre requerido",
        description: "Por favor ingresa tu nombre completo.",
        variant: "destructive",
      });
      return;
    }

    setSavingProfile(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        data: {
          full_name: trimmedName,
          phone: trimmedPhone,
        },
      });
      if (error) throw error;

      onUserUpdated?.({
        ...user,
        user_metadata: {
          ...user.user_metadata,
          full_name: trimmedName,
          phone: trimmedPhone,
        },
      });

      toast({
        title: "Perfil actualizado",
        description: "Tu información personal se ha guardado correctamente.",
        variant: "success",
      });
    } catch (error) {
      console.error("Error updating profile:", error);
      toast({
        title: "Error",
        description: "No se pudo actualizar el perfil. Inténtalo nuevamente.",
        variant: "destructive",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const openAvatarEditor = (file: File | null = null) => {
    setSelectedAvatarFile(file);
    setAvatarDialogOpen(true);
  };

  const handleAvatarUpdated = (newUrl: string | null) => {
    setProfile((prev) => ({ ...prev, avatarUrl: newUrl || "" }));
    onUserUpdated?.({
      ...user,
      user_metadata: {
        ...user.user_metadata,
        avatar_url: newUrl || undefined,
      },
    });
    router.refresh();
  };

  const handleAddShippingAddress = () => {
    if (
      !newShippingAddress.street.trim() ||
      !newShippingAddress.city.trim() ||
      !newShippingAddress.postal_code.trim()
    ) {
      toast({
        title: "Campos incompletos",
        description: "Calle, ciudad y código postal son requeridos para la dirección de envío.",
        variant: "destructive",
      });
      return;
    }

    setCompanyInfo((prev) => ({
      ...prev,
      shippingAddresses: [
        ...prev.shippingAddresses,
        {
          ...newShippingAddress,
          name: newShippingAddress.name?.trim() || `Dirección ${prev.shippingAddresses.length + 1}`,
          street: newShippingAddress.street.trim(),
          street2: newShippingAddress.street2?.trim() || undefined,
          city: newShippingAddress.city.trim(),
          state: newShippingAddress.state.trim(),
          postal_code: newShippingAddress.postal_code.trim(),
          phone: newShippingAddress.phone?.trim() || undefined,
        },
      ],
    }));
    setNewShippingAddress({ ...EMPTY_ADDRESS });
    setShowAddShipping(false);
  };

  const handleRemoveShippingAddress = (index: number) => {
    setCompanyInfo((prev) => ({
      ...prev,
      shippingAddresses: prev.shippingAddresses.filter((_, i) => i !== index),
    }));
  };

  const updateCompany = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!company || !canEditCompany) return;

    const trimmedName = companyInfo.name.trim();
    const trimmedEmail = companyInfo.email.trim();
    const trimmedTaxId = companyInfo.taxId.trim();

    if (!trimmedName || !trimmedEmail || !trimmedTaxId) {
      toast({
        title: "Campos obligatorios",
        description: "Razón social, email de contacto y RFC/NIF/CUIT son requeridos.",
        variant: "destructive",
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      toast({
        title: "Email inválido",
        description: "Ingresa un email de contacto válido para la empresa.",
        variant: "destructive",
      });
      return;
    }

    setSavingCompany(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("companies")
        .update({
          name: trimmedName,
          trade_name: companyInfo.tradeName.trim() || null,
          email: trimmedEmail,
          phone: companyInfo.phone.trim() || null,
          tax_id: trimmedTaxId,
          website: companyInfo.website.trim() || null,
          billing_address: companyInfo.billingAddress,
          shipping_addresses: companyInfo.shippingAddresses,
        })
        .eq("id", company.id)
        .select("*")
        .single();

      if (error) throw error;

      const updatedCompany = data as Company;
      setCompanyInfo(buildCompanyFormState(updatedCompany));
      onCompanyUpdated?.(updatedCompany);

      toast({
        title: "Empresa actualizada",
        description: "La información de tu empresa se ha guardado correctamente.",
        variant: "success",
      });
    } catch (error) {
      console.error("Error updating company:", error);
      toast({
        title: "Error",
        description:
          "No se pudo actualizar la empresa. Verifica que tengas permisos y que el RFC/NIF/CUIT no esté duplicado.",
        variant: "destructive",
      });
    } finally {
      setSavingCompany(false);
    }
  };

  const updatePassword = async (e?: React.FormEvent) => {
    e?.preventDefault();

    if (hasEmailProvider && !password.current) {
      toast({
        title: "Contraseña actual requerida",
        description: "Ingresa tu contraseña actual para confirmar el cambio.",
        variant: "destructive",
      });
      return;
    }

    if (password.new.length < 8) {
      toast({
        title: "Contraseña muy corta",
        description: "La nueva contraseña debe tener al menos 8 caracteres.",
        variant: "destructive",
      });
      return;
    }

    if (password.new !== password.confirm) {
      toast({
        title: "Error",
        description: "Las contraseñas no coinciden.",
        variant: "destructive",
      });
      return;
    }

    if (hasEmailProvider && password.current === password.new) {
      toast({
        title: "Sin cambios",
        description: "La nueva contraseña debe ser diferente a la actual.",
        variant: "destructive",
      });
      return;
    }

    setSavingPassword(true);
    try {
      const supabase = createClient();

      if (hasEmailProvider) {
        const { error: verifyError } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: password.current,
        });
        if (verifyError) {
          toast({
            title: "Contraseña incorrecta",
            description: "La contraseña actual no es válida.",
            variant: "destructive",
          });
          return;
        }
      }

      const { error } = await supabase.auth.updateUser({
        password: password.new,
      });
      if (error) throw error;

      setPassword({ current: "", new: "", confirm: "" });
      toast({
        title: "Contraseña actualizada",
        description: "Tu contraseña se ha cambiado correctamente.",
        variant: "success",
      });
    } catch (error) {
      console.error("Error updating password:", error);
      toast({
        title: "Error",
        description: "No se pudo cambiar la contraseña.",
        variant: "destructive",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSignOutOtherSessions = async () => {
    setSigningOutOthers(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut({ scope: "others" });
      if (error) throw error;
      toast({
        title: "Sesiones cerradas",
        description: "Se cerraron todas las demás sesiones activas en otros dispositivos.",
        variant: "success",
      });
    } catch (error) {
      console.error("Error signing out other sessions:", error);
      toast({
        title: "Error",
        description: "No se pudieron cerrar las otras sesiones.",
        variant: "destructive",
      });
    } finally {
      setSigningOutOthers(false);
    }
  };

  const handleStartMfaEnroll = async () => {
    setEnrollingMfa(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `Authenticator (${new Date().toLocaleDateString("es-ES")})`,
      });
      if (error) throw error;

      setPendingEnrollment({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
      setMfaCode("");
      setMfaDialogOpen(true);
    } catch (error) {
      console.error("Error enrolling MFA:", error);
      toast({
        title: "No se pudo iniciar 2FA",
        description:
          "Verifica que la autenticación de dos factores (TOTP) esté habilitada en la configuración de autenticación.",
        variant: "destructive",
      });
    } finally {
      setEnrollingMfa(false);
    }
  };

  const handleCancelMfaDialog = async (open: boolean) => {
    if (!open && pendingEnrollment) {
      const factorIdToClean = pendingEnrollment.factorId;
      setPendingEnrollment(null);
      setMfaCode("");
      try {
        const supabase = createClient();
        await supabase.auth.mfa.unenroll({ factorId: factorIdToClean });
      } catch {
        // Ignore cleanup errors for unverified factors
      }
    }
    setMfaDialogOpen(open);
  };

  const handleVerifyMfa = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!pendingEnrollment) return;

    const cleanCode = mfaCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanCode)) {
      toast({
        title: "Código inválido",
        description: "Ingresa el código de 6 dígitos generado por tu app de autenticación.",
        variant: "destructive",
      });
      return;
    }

    setVerifyingMfa(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: pendingEnrollment.factorId,
        code: cleanCode,
      });
      if (error) throw error;

      const { data: listData } = await supabase.auth.mfa.listFactors();
      setMfaFactors(
        (listData?.totp || []).filter((factor) => factor.status === "verified")
      );
      setPendingEnrollment(null);
      setMfaCode("");
      setMfaDialogOpen(false);

      toast({
        title: "2FA activado",
        description: "La autenticación de dos factores se ha configurado correctamente.",
        variant: "success",
      });
    } catch (error) {
      console.error("Error verifying MFA:", error);
      toast({
        title: "Código incorrecto",
        description: "El código ingresado no es válido o expiró. Inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setVerifyingMfa(false);
    }
  };

  const handleRemoveMfaFactor = async (factorId: string) => {
    setRemovingFactorId(factorId);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw error;

      setMfaFactors((prev) => prev.filter((factor) => factor.id !== factorId));
      toast({
        title: "2FA desactivado",
        description: "Se ha eliminado el método de autenticación de dos factores.",
      });
    } catch (error) {
      console.error("Error unenrolling MFA:", error);
      toast({
        title: "Error",
        description: "No se pudo desactivar 2FA. Es posible que debas iniciar sesión nuevamente.",
        variant: "destructive",
      });
    } finally {
      setRemovingFactorId(null);
    }
  };

  const handleCopySecret = async () => {
    if (!pendingEnrollment?.secret) return;
    try {
      await navigator.clipboard.writeText(pendingEnrollment.secret);
      toast({
        title: "Clave copiada",
        description: "La clave secreta se copió al portapapeles.",
      });
    } catch {
      toast({
        title: "No se pudo copiar",
        description: "Copia la clave manualmente desde el recuadro.",
        variant: "destructive",
      });
    }
  };

  const updateNotifications = async () => {
    setSavingNotifications(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        data: {
          notification_preferences: notifications,
        },
      });
      if (error) throw error;

      onUserUpdated?.({
        ...user,
        user_metadata: {
          ...user.user_metadata,
          notification_preferences: notifications,
        },
      });

      toast({
        title: "Preferencias guardadas",
        description: "Tus preferencias de notificación se han actualizado.",
        variant: "success",
      });
    } catch (error) {
      console.error("Error updating notifications:", error);
      toast({
        title: "Error",
        description: "No se pudieron guardar las preferencias.",
        variant: "destructive",
      });
    } finally {
      setSavingNotifications(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.push("/auth/login");
      router.refresh();
    } catch (error) {
      console.error("Error signing out:", error);
      toast({
        title: "Error",
        description: "No se pudo cerrar sesión. Inténtalo nuevamente.",
        variant: "destructive",
      });
      setSigningOut(false);
    }
  };

  const companyStatusInfo = company
    ? COMPANY_STATUS_CONFIG[company.status] || {
        label: company.status,
        variant: "warning" as const,
      }
    : null;

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Mi Cuenta</h1>
        <p className="text-muted-foreground">Gestiona tu perfil, empresa y preferencias</p>
      </div>

      {loadError && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            No se pudieron cargar todos los datos de tu cuenta. Verifica la conexión e inténtalo
            nuevamente.
          </span>
        </div>
      )}

      <div className="grid lg:grid-cols-4 gap-8">
        <aside className="lg:col-span-1">
          <Card>
            <CardContent className="pt-6">
              <div className="text-center space-y-4">
                <div className="relative inline-block">
                  <button
                    type="button"
                    onClick={() => openAvatarEditor(null)}
                    className="group relative rounded-full focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                    aria-label="Cambiar o editar foto de perfil"
                  >
                    <Avatar className="h-24 w-24 mx-auto">
                      <AvatarImage
                        src={profile.avatarUrl || user.user_metadata?.avatar_url}
                        alt={displayName}
                      />
                      <AvatarFallback className="text-2xl">{avatarInitials}</AvatarFallback>
                    </Avatar>
                    <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                      <Camera className="h-6 w-6 text-white" />
                    </span>
                    <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-sm">
                      <Camera className="h-4 w-4" />
                    </span>
                  </button>
                </div>
                <div>
                  <h3 className="font-semibold">{displayName}</h3>
                  <p className="text-sm text-muted-foreground break-all">{user.email}</p>
                  <Badge variant="secondary" className="mt-2">
                    {ROLE_LABELS[role] || role}
                  </Badge>
                </div>
                {user.created_at && (
                  <p className="text-xs text-muted-foreground">
                    Miembro desde {formatDate(user.created_at, undefined, "es-ES")}
                  </p>
                )}
                {company && companyStatusInfo && (
                  <div className="pt-4 border-t">
                    <p className="text-sm text-muted-foreground">Empresa</p>
                    <p className="font-medium">{company.trade_name || company.name}</p>
                    <Badge variant={companyStatusInfo.variant} className="mt-1">
                      {companyStatusInfo.label}
                    </Badge>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardContent className="p-4">
              <nav className="space-y-1" aria-label="Secciones de cuenta">
                {(
                  [
                    { id: "profile", label: "Perfil", icon: User },
                    { id: "company", label: "Mi Empresa", icon: Building2 },
                    { id: "security", label: "Seguridad", icon: Lock },
                    { id: "notifications", label: "Notificaciones", icon: Bell },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={activeTab === tab.id ? "page" : undefined}
                    className={`w-full flex items-center gap-3 px-4 py-2 rounded-lg text-sm transition-colors ${
                      activeTab === tab.id
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    }`}
                  >
                    <tab.icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                ))}
                <Separator className="my-2" />
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="w-full flex items-center gap-3 px-4 py-2 rounded-lg text-sm text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" />
                  {signingOut ? "Cerrando sesión..." : "Cerrar Sesión"}
                </button>
              </nav>
            </CardContent>
          </Card>
        </aside>

        <div className="lg:col-span-3 space-y-6">
          {activeTab === "profile" && (
            <Card>
              <CardHeader>
                <CardTitle>Información Personal</CardTitle>
                <CardDescription>Actualiza tu nombre y datos de contacto</CardDescription>
              </CardHeader>
              <CardContent>
                <input
                  ref={avatarFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      openAvatarEditor(file);
                    }
                    e.target.value = "";
                  }}
                />

                <div className="mb-6 flex flex-wrap items-center gap-4 rounded-lg border bg-muted/30 p-4">
                  <Avatar className="h-16 w-16 shrink-0">
                    <AvatarImage
                      src={profile.avatarUrl || user.user_metadata?.avatar_url}
                      alt={displayName}
                    />
                    <AvatarFallback className="text-lg">{avatarInitials}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-[200px] space-y-1">
                    <p className="text-sm font-medium">Foto de Perfil</p>
                    <p className="text-xs text-muted-foreground">
                      Sube una imagen nueva o edita el encuadre, zoom y rotación de tu foto actual.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => avatarFileInputRef.current?.click()}
                    >
                      <Upload className="mr-1.5 h-3.5 w-3.5" />
                      Subir imagen
                    </Button>
                    {(profile.avatarUrl || user.user_metadata?.avatar_url) && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => openAvatarEditor(null)}
                      >
                        <Pencil className="mr-1.5 h-3.5 w-3.5" />
                        Editar foto
                      </Button>
                    )}
                  </div>
                </div>

                <form onSubmit={updateProfile} className="space-y-6">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="fullName">Nombre Completo</Label>
                      <Input
                        id="fullName"
                        value={profile.fullName}
                        onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                        placeholder="Juan Pérez"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={profile.email}
                        disabled
                        className="bg-muted"
                      />
                    </div>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="phone">Teléfono</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={profile.phone}
                        onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                        placeholder="+52 55 0000 0000"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" loading={savingProfile}>
                      <Save className="mr-2 h-4 w-4" />
                      Guardar Cambios
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {activeTab === "company" && !company && (
            <CompanySetupCard
              defaultEmail={user.email}
              onSuccess={(createdCompany) => {
                setCompanyInfo(buildCompanyFormState(createdCompany));
                onCompanyUpdated?.(createdCompany);
              }}
            />
          )}

          {activeTab === "company" && company && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Información de la Empresa</CardTitle>
                  <CardDescription>Datos fiscales, de contacto y direcciones</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {!canEditCompany && (
                    <div
                      role="status"
                      className="flex items-center gap-2 rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>
                        Tu rol actual ({ROLE_LABELS[role] || role}) solo permite consultar los
                        datos de la empresa. Contacta a un administrador o gerente para
                        modificarlos.
                      </span>
                    </div>
                  )}

                  <form onSubmit={updateCompany} className="space-y-6">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="companyName">Razón Social</Label>
                        <Input
                          id="companyName"
                          value={companyInfo.name}
                          onChange={(e) => setCompanyInfo({ ...companyInfo, name: e.target.value })}
                          disabled={!canEditCompany}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="tradeName">Nombre Comercial</Label>
                        <Input
                          id="tradeName"
                          value={companyInfo.tradeName}
                          onChange={(e) =>
                            setCompanyInfo({ ...companyInfo, tradeName: e.target.value })
                          }
                          disabled={!canEditCompany}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="companyEmail">Email de Contacto</Label>
                        <Input
                          id="companyEmail"
                          type="email"
                          value={companyInfo.email}
                          onChange={(e) =>
                            setCompanyInfo({ ...companyInfo, email: e.target.value })
                          }
                          disabled={!canEditCompany}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="companyPhone">Teléfono</Label>
                        <Input
                          id="companyPhone"
                          type="tel"
                          value={companyInfo.phone}
                          onChange={(e) =>
                            setCompanyInfo({ ...companyInfo, phone: e.target.value })
                          }
                          disabled={!canEditCompany}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="taxId">RFC / NIF / CUIT</Label>
                        <Input
                          id="taxId"
                          value={companyInfo.taxId}
                          onChange={(e) =>
                            setCompanyInfo({ ...companyInfo, taxId: e.target.value })
                          }
                          placeholder="XAXX010101000"
                          disabled={!canEditCompany}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="website">Sitio Web</Label>
                        <Input
                          id="website"
                          type="url"
                          value={companyInfo.website}
                          onChange={(e) =>
                            setCompanyInfo({ ...companyInfo, website: e.target.value })
                          }
                          placeholder="https://empresa.com"
                          disabled={!canEditCompany}
                        />
                      </div>
                    </div>

                    <Separator />

                    <div className="space-y-4">
                      <h4 className="font-medium">Dirección de Facturación</h4>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2 md:col-span-2">
                          <Label htmlFor="street">Calle y Número</Label>
                          <Input
                            id="street"
                            value={companyInfo.billingAddress?.street || ""}
                            onChange={(e) =>
                              setCompanyInfo({
                                ...companyInfo,
                                billingAddress: {
                                  ...companyInfo.billingAddress,
                                  street: e.target.value,
                                },
                              })
                            }
                            disabled={!canEditCompany}
                          />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                          <Label htmlFor="street2">Interior / Colonia / Referencia</Label>
                          <Input
                            id="street2"
                            value={companyInfo.billingAddress?.street2 || ""}
                            onChange={(e) =>
                              setCompanyInfo({
                                ...companyInfo,
                                billingAddress: {
                                  ...companyInfo.billingAddress,
                                  street2: e.target.value,
                                },
                              })
                            }
                            disabled={!canEditCompany}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="city">Ciudad</Label>
                          <Input
                            id="city"
                            value={companyInfo.billingAddress?.city || ""}
                            onChange={(e) =>
                              setCompanyInfo({
                                ...companyInfo,
                                billingAddress: {
                                  ...companyInfo.billingAddress,
                                  city: e.target.value,
                                },
                              })
                            }
                            disabled={!canEditCompany}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="state">Estado / Provincia</Label>
                          <Input
                            id="state"
                            value={companyInfo.billingAddress?.state || ""}
                            onChange={(e) =>
                              setCompanyInfo({
                                ...companyInfo,
                                billingAddress: {
                                  ...companyInfo.billingAddress,
                                  state: e.target.value,
                                },
                              })
                            }
                            disabled={!canEditCompany}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="postalCode">Código Postal</Label>
                          <Input
                            id="postalCode"
                            value={companyInfo.billingAddress?.postal_code || ""}
                            onChange={(e) =>
                              setCompanyInfo({
                                ...companyInfo,
                                billingAddress: {
                                  ...companyInfo.billingAddress,
                                  postal_code: e.target.value,
                                },
                              })
                            }
                            disabled={!canEditCompany}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="country">País</Label>
                          <select
                            id="country"
                            value={companyInfo.billingAddress?.country || "US"}
                            onChange={(e) =>
                              setCompanyInfo({
                                ...companyInfo,
                                billingAddress: {
                                  ...companyInfo.billingAddress,
                                  country: e.target.value,
                                },
                              })
                            }
                            disabled={!canEditCompany}
                            className="flex h-10 w-full items-center px-3 text-sm border border-input bg-background rounded-md disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {COUNTRY_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <Separator />

                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-medium">Direcciones de Envío</h4>
                          <p className="text-sm text-muted-foreground">
                            Almacenes o sucursales de entrega para tus pedidos
                          </p>
                        </div>
                        {canEditCompany && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setShowAddShipping((prev) => !prev)}
                          >
                            <Plus className="mr-1 h-4 w-4" />
                            Agregar Dirección
                          </Button>
                        )}
                      </div>

                      {companyInfo.shippingAddresses.length === 0 ? (
                        <p className="text-sm text-muted-foreground rounded-lg border border-dashed p-4 text-center">
                          No hay direcciones de envío registradas.
                        </p>
                      ) : (
                        <div className="grid gap-3 md:grid-cols-2">
                          {companyInfo.shippingAddresses.map((addr, idx) => (
                            <div
                              key={`${addr.street}-${addr.postal_code}-${idx}`}
                              className="flex items-start justify-between gap-3 rounded-lg border p-4"
                            >
                              <div className="flex items-start gap-2.5 text-sm">
                                <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                                <div>
                                  <p className="font-medium">
                                    {addr.name || `Dirección ${idx + 1}`}
                                  </p>
                                  <p className="text-muted-foreground">
                                    {addr.street}
                                    {addr.street2 ? `, ${addr.street2}` : ""}
                                  </p>
                                  <p className="text-muted-foreground">
                                    {[addr.city, addr.state, addr.postal_code]
                                      .filter(Boolean)
                                      .join(", ")}
                                    {addr.country ? ` · ${addr.country}` : ""}
                                  </p>
                                  {addr.phone && (
                                    <p className="text-xs text-muted-foreground mt-1">
                                      Tel: {addr.phone}
                                    </p>
                                  )}
                                </div>
                              </div>
                              {canEditCompany && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Eliminar dirección ${addr.name || idx + 1}`}
                                  onClick={() => handleRemoveShippingAddress(idx)}
                                  className="text-destructive hover:text-destructive shrink-0"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {showAddShipping && canEditCompany && (
                        <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
                          <h5 className="text-sm font-medium">Nueva Dirección de Envío</h5>
                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="space-y-1.5">
                              <Label htmlFor="shipName">Nombre / Alias</Label>
                              <Input
                                id="shipName"
                                value={newShippingAddress.name || ""}
                                onChange={(e) =>
                                  setNewShippingAddress({
                                    ...newShippingAddress,
                                    name: e.target.value,
                                  })
                                }
                                placeholder="Almacén Norte"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="shipPhone">Teléfono de Recepción</Label>
                              <Input
                                id="shipPhone"
                                type="tel"
                                value={newShippingAddress.phone || ""}
                                onChange={(e) =>
                                  setNewShippingAddress({
                                    ...newShippingAddress,
                                    phone: e.target.value,
                                  })
                                }
                              />
                            </div>
                            <div className="space-y-1.5 md:col-span-2">
                              <Label htmlFor="shipStreet">Calle y Número</Label>
                              <Input
                                id="shipStreet"
                                value={newShippingAddress.street}
                                onChange={(e) =>
                                  setNewShippingAddress({
                                    ...newShippingAddress,
                                    street: e.target.value,
                                  })
                                }
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="shipCity">Ciudad</Label>
                              <Input
                                id="shipCity"
                                value={newShippingAddress.city}
                                onChange={(e) =>
                                  setNewShippingAddress({
                                    ...newShippingAddress,
                                    city: e.target.value,
                                  })
                                }
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="shipState">Estado / Provincia</Label>
                              <Input
                                id="shipState"
                                value={newShippingAddress.state}
                                onChange={(e) =>
                                  setNewShippingAddress({
                                    ...newShippingAddress,
                                    state: e.target.value,
                                  })
                                }
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="shipPostal">Código Postal</Label>
                              <Input
                                id="shipPostal"
                                value={newShippingAddress.postal_code}
                                onChange={(e) =>
                                  setNewShippingAddress({
                                    ...newShippingAddress,
                                    postal_code: e.target.value,
                                  })
                                }
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="shipCountry">País</Label>
                              <select
                                id="shipCountry"
                                value={newShippingAddress.country}
                                onChange={(e) =>
                                  setNewShippingAddress({
                                    ...newShippingAddress,
                                    country: e.target.value,
                                  })
                                }
                                className="flex h-10 w-full items-center px-3 text-sm border border-input bg-background rounded-md"
                              >
                                {COUNTRY_OPTIONS.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setShowAddShipping(false);
                                setNewShippingAddress({ ...EMPTY_ADDRESS });
                              }}
                            >
                              Cancelar
                            </Button>
                            <Button type="button" size="sm" onClick={handleAddShippingAddress}>
                              Añadir a la lista
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>

                    {canEditCompany && (
                      <div className="flex justify-end">
                        <Button type="submit" loading={savingCompany}>
                          <Save className="mr-2 h-4 w-4" />
                          Guardar Cambios
                        </Button>
                      </div>
                    )}
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <CreditCard className="h-5 w-5 text-muted-foreground" />
                    Condiciones Comerciales
                  </CardTitle>
                  <CardDescription>
                    Términos asignados a tu cuenta mayorista (gestionados por el administrador)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-lg border p-4">
                      <p className="text-xs text-muted-foreground">Límite de Crédito</p>
                      <p className="mt-1 text-lg font-semibold">
                        {formatCurrency(company.credit_limit || 0, company.currency || "USD")}
                      </p>
                    </div>
                    <div className="rounded-lg border p-4">
                      <p className="text-xs text-muted-foreground">Plazo de Pago</p>
                      <p className="mt-1 text-lg font-semibold">
                        {company.payment_terms_days > 0
                          ? `Net ${company.payment_terms_days} días`
                          : "Pago de contado"}
                      </p>
                    </div>
                    <div className="rounded-lg border p-4">
                      <p className="text-xs text-muted-foreground">Moneda</p>
                      <p className="mt-1 text-lg font-semibold">{company.currency || "USD"}</p>
                    </div>
                    <div className="rounded-lg border p-4">
                      <p className="text-xs text-muted-foreground">Exención Fiscal</p>
                      <p className="mt-1 text-lg font-semibold">
                        {company.tax_exempt ? "Exento" : "Estándar"}
                      </p>
                      {company.tax_exempt && company.tax_exempt_certificate && (
                        <p className="text-xs text-muted-foreground truncate">
                          Cert: {company.tax_exempt_certificate}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {activeTab === "security" && (
            <Card>
              <CardHeader>
                <CardTitle>Seguridad y Contraseña</CardTitle>
                <CardDescription>
                  Cambia tu contraseña y gestiona la seguridad de tu cuenta
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <form onSubmit={updatePassword} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium">Cambiar Contraseña</h4>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowPasswords((prev) => !prev)}
                    >
                      {showPasswords ? (
                        <>
                          <EyeOff className="mr-1.5 h-4 w-4" />
                          Ocultar
                        </>
                      ) : (
                        <>
                          <Eye className="mr-1.5 h-4 w-4" />
                          Mostrar
                        </>
                      )}
                    </Button>
                  </div>

                  {!hasEmailProvider && (
                    <p className="text-xs text-muted-foreground">
                      Iniciaste sesión con un proveedor externo. Puedes establecer una contraseña
                      para acceder también con tu email.
                    </p>
                  )}

                  <div className="grid gap-4 md:grid-cols-3">
                    {hasEmailProvider && (
                      <div className="space-y-2">
                        <Label htmlFor="currentPassword">Contraseña Actual</Label>
                        <Input
                          id="currentPassword"
                          type={showPasswords ? "text" : "password"}
                          value={password.current}
                          onChange={(e) => setPassword({ ...password, current: e.target.value })}
                          autoComplete="current-password"
                          required
                        />
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="newPassword">Nueva Contraseña</Label>
                      <Input
                        id="newPassword"
                        type={showPasswords ? "text" : "password"}
                        value={password.new}
                        onChange={(e) => setPassword({ ...password, new: e.target.value })}
                        autoComplete="new-password"
                        minLength={8}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirmar Nueva Contraseña</Label>
                      <Input
                        id="confirmPassword"
                        type={showPasswords ? "text" : "password"}
                        value={password.confirm}
                        onChange={(e) => setPassword({ ...password, confirm: e.target.value })}
                        autoComplete="new-password"
                        minLength={8}
                        required
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" loading={savingPassword}>
                      <Save className="mr-2 h-4 w-4" />
                      Actualizar Contraseña
                    </Button>
                  </div>
                </form>

                <Separator />

                <div className="space-y-4">
                  <h4 className="font-medium">Sesiones Activas</h4>
                  <p className="text-sm text-muted-foreground">
                    Gestiona los dispositivos donde has iniciado sesión
                  </p>
                  <div className="border rounded-lg p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <Monitor className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">Sesión Actual</p>
                          <p className="text-sm text-muted-foreground">
                            {clientEnv}
                            {user.last_sign_in_at
                              ? ` · Último acceso: ${formatDateTime(user.last_sign_in_at, "es-ES")}`
                              : ""}
                          </p>
                        </div>
                      </div>
                      <Badge variant="success">Activa</Badge>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={handleSignOutOtherSessions}
                    loading={signingOutOthers}
                  >
                    <AlertCircle className="mr-2 h-4 w-4" />
                    Cerrar Todas las Demás Sesiones
                  </Button>
                </div>

                <Separator />

                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="font-medium">Autenticación de Dos Factores (2FA)</h4>
                      <p className="text-sm text-muted-foreground">
                        Añade una capa extra de seguridad con una app de autenticación (TOTP)
                      </p>
                    </div>
                    <Badge variant={mfaFactors.length > 0 ? "success" : "gray"}>
                      {mfaFactors.length > 0 ? "Activado" : "Desactivado"}
                    </Badge>
                  </div>

                  {loadingMfa ? (
                    <p className="text-sm text-muted-foreground">
                      Comprobando estado de 2FA...
                    </p>
                  ) : mfaFactors.length > 0 ? (
                    <div className="space-y-3">
                      {mfaFactors.map((factor) => (
                        <div
                          key={factor.id}
                          className="flex items-center justify-between gap-4 rounded-lg border p-4"
                        >
                          <div className="flex items-center gap-3">
                            <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
                            <div>
                              <p className="text-sm font-medium">
                                {factor.friendly_name || "Aplicación de autenticación (TOTP)"}
                              </p>
                              {factor.created_at && (
                                <p className="text-xs text-muted-foreground">
                                  Configurado el {formatDate(factor.created_at, undefined, "es-ES")}
                                </p>
                              )}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            loading={removingFactorId === factor.id}
                            onClick={() => handleRemoveMfaFactor(factor.id)}
                          >
                            Desactivar
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleStartMfaEnroll}
                      loading={enrollingMfa}
                    >
                      <Shield className="mr-2 h-4 w-4" />
                      Configurar 2FA
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === "notifications" && (
            <Card>
              <CardHeader>
                <CardTitle>Preferencias de Notificación</CardTitle>
                <CardDescription>Elige qué notificaciones quieres recibir</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <h4 className="font-medium">Por Email</h4>
                  <div className="space-y-4">
                    {(
                      [
                        {
                          key: "orderEmail",
                          label: "Nuevos Pedidos",
                          desc: "Recibir confirmación cuando se crea o actualiza un pedido",
                        },
                        {
                          key: "rfqEmail",
                          label: "Solicitudes de Presupuesto (RFQ)",
                          desc: "Notificaciones sobre respuestas y cambios en tus RFQs",
                        },
                        {
                          key: "quoteEmail",
                          label: "Cotizaciones",
                          desc: "Cuando recibas una nueva cotización o esté por vencer",
                        },
                        {
                          key: "lowStockEmail",
                          label: "Alertas de Stock Bajo",
                          desc: "Avisos cuando productos frecuentes tengan disponibilidad baja",
                        },
                        {
                          key: "weeklyReport",
                          label: "Reporte Semanal",
                          desc: "Resumen de actividad y pedidos de la semana",
                        },
                      ] as const
                    ).map((item) => (
                      <div key={item.key} className="flex items-center justify-between gap-4">
                        <div className="flex-1">
                          <Label htmlFor={`notif-${item.key}`} className="font-medium cursor-pointer">
                            {item.label}
                          </Label>
                          <p className="text-sm text-muted-foreground">{item.desc}</p>
                        </div>
                        <Switch
                          id={`notif-${item.key}`}
                          checked={notifications[item.key]}
                          onCheckedChange={(checked) =>
                            setNotifications((prev) => ({ ...prev, [item.key]: checked }))
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <Separator />

                <div className="space-y-4">
                  <h4 className="font-medium">Por SMS</h4>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1">
                      <Label htmlFor="notif-smsNotifications" className="font-medium cursor-pointer">
                        Notificaciones Urgentes por SMS
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Recibir SMS para alertas críticas de envío o seguridad
                      </p>
                    </div>
                    <Switch
                      id="notif-smsNotifications"
                      checked={notifications.smsNotifications}
                      onCheckedChange={(checked) =>
                        setNotifications((prev) => ({ ...prev, smsNotifications: checked }))
                      }
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="button" onClick={updateNotifications} loading={savingNotifications}>
                    <Save className="mr-2 h-4 w-4" />
                    Guardar Preferencias
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={mfaDialogOpen} onOpenChange={handleCancelMfaDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configurar Autenticación de Dos Factores</DialogTitle>
            <DialogDescription>
              Escanea el código QR con Google Authenticator, Authy o tu aplicación TOTP preferida
              e ingresa el código de 6 dígitos para confirmar.
            </DialogDescription>
          </DialogHeader>

          {pendingEnrollment && (
            <form onSubmit={handleVerifyMfa} className="space-y-4">
              <div className="flex justify-center rounded-lg border bg-white p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pendingEnrollment.qrCode}
                  alt="Código QR para autenticación de dos factores"
                  className="h-48 w-48"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Clave manual</Label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 rounded-md border bg-muted px-3 py-2 text-xs font-mono break-all">
                    {pendingEnrollment.secret}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={handleCopySecret}
                    aria-label="Copiar clave secreta"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="mfaCode">Código de Verificación (6 dígitos)</Label>
                <Input
                  id="mfaCode"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                  required
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleCancelMfaDialog(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" loading={verifyingMfa}>
                  Verificar y Activar
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AvatarEditorDialog
        open={avatarDialogOpen}
        onOpenChange={(open) => {
          setAvatarDialogOpen(open);
          if (!open) setSelectedAvatarFile(null);
        }}
        currentAvatarUrl={profile.avatarUrl || user.user_metadata?.avatar_url}
        initialFile={selectedAvatarFile}
        onAvatarUpdated={handleAvatarUpdated}
      />
    </div>
  );
}
