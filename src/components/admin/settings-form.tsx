"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/hooks/use-toast";

interface Settings {
  general: {
    siteName: string;
    siteDescription: string;
    defaultCurrency: string;
    defaultLanguage: string;
    timezone: string;
  };
  b2b: {
    requireApproval: boolean;
    allowGuestOrders: boolean;
    defaultPaymentTerms: number;
    minOrderAmount: number;
    requireMOQ: boolean;
  };
  notifications: {
    orderEmail: boolean;
    rfqEmail: boolean;
    quoteEmail: boolean;
    lowStockEmail: boolean;
    weeklyReport: boolean;
  };
  integrations: {
    paypalEnabled: boolean;
    paypalClientId: string;
    paypalWebhookId: string;
    erpWebhookUrl: string;
    erpWebhookSecret: string;
  };
}

const defaultSettings: Settings = {
  general: {
    siteName: "B2B Wholesale",
    siteDescription: "Plataforma mayorista B2B",
    defaultCurrency: "USD",
    defaultLanguage: "es",
    timezone: "America/Mexico_City",
  },
  b2b: {
    requireApproval: true,
    allowGuestOrders: false,
    defaultPaymentTerms: 30,
    minOrderAmount: 100,
    requireMOQ: true,
  },
  notifications: {
    orderEmail: true,
    rfqEmail: true,
    quoteEmail: true,
    lowStockEmail: true,
    weeklyReport: false,
  },
  integrations: {
    paypalEnabled: true,
    paypalClientId: "",
    paypalWebhookId: "",
    erpWebhookUrl: "",
    erpWebhookSecret: "",
  },
};

export function SettingsForm() {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("general");

  useEffect(() => {
    let active = true;
    async function loadSettings() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("settings")
          .select("general, b2b, notifications, integrations")
          .eq("id", "global")
          .maybeSingle();

        if (!error && data && active) {
          setSettings({
            general: { ...defaultSettings.general, ...(data.general || {}) },
            b2b: { ...defaultSettings.b2b, ...(data.b2b || {}) },
            notifications: { ...defaultSettings.notifications, ...(data.notifications || {}) },
            integrations: { ...defaultSettings.integrations, ...(data.integrations || {}) },
          });
        }
      } catch (error) {
        console.error("Error loading settings:", error);
      } finally {
        if (active) setInitialLoading(false);
      }
    }
    void loadSettings();
    return () => {
      active = false;
    };
  }, []);

  const updateSetting = <K extends keyof Settings>(
    section: K,
    key: keyof Settings[K],
    value: Settings[K][keyof Settings[K]]
  ) => {
    setSettings((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
    }));
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase.from("settings").upsert({
        id: "global",
        general: settings.general,
        b2b: settings.b2b,
        notifications: settings.notifications,
        integrations: settings.integrations,
        updated_by: user?.id || null,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      toast({
        title: "Configuración guardada",
        description: "Los cambios se han aplicado correctamente.",
        variant: "success",
      });
    } catch (error) {
      console.error("Error saving settings:", error);
      toast({
        title: "Error",
        description: "No se pudo guardar la configuración.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Cargando configuración...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="b2b">B2B</TabsTrigger>
          <TabsTrigger value="notifications">Notificaciones</TabsTrigger>
          <TabsTrigger value="integrations">Integraciones</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Configuración General</CardTitle>
              <CardDescription>Información básica de tu plataforma</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="siteName">Nombre del Sitio</Label>
                  <Input
                    id="siteName"
                    value={settings.general.siteName}
                    onChange={(e) => updateSetting("general", "siteName", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="defaultCurrency">Moneda por Defecto</Label>
                  <Select value={settings.general.defaultCurrency} onValueChange={(v) => updateSetting("general", "defaultCurrency", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USD">USD - Dólar Estadounidense</SelectItem>
                      <SelectItem value="MXN">MXN - Peso Mexicano</SelectItem>
                      <SelectItem value="EUR">EUR - Euro</SelectItem>
                      <SelectItem value="COP">COP - Peso Colombiano</SelectItem>
                      <SelectItem value="PEN">PEN - Sol Peruano</SelectItem>
                      <SelectItem value="ARS">ARS - Peso Argentino</SelectItem>
                      <SelectItem value="CLP">CLP - Peso Chileno</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="defaultLanguage">Idioma por Defecto</Label>
                  <Select value={settings.general.defaultLanguage} onValueChange={(v) => updateSetting("general", "defaultLanguage", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="es">Español</SelectItem>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="pt">Português</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="timezone">Zona Horaria</Label>
                  <Select value={settings.general.timezone} onValueChange={(v) => updateSetting("general", "timezone", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="America/Mexico_City">México (CDMX)</SelectItem>
                      <SelectItem value="America/Bogota">Colombia (Bogotá)</SelectItem>
                      <SelectItem value="America/Lima">Perú (Lima)</SelectItem>
                      <SelectItem value="America/Argentina/Buenos_Aires">Argentina (Buenos Aires)</SelectItem>
                      <SelectItem value="America/Santiago">Chile (Santiago)</SelectItem>
                      <SelectItem value="America/New_York">EST (Nueva York)</SelectItem>
                      <SelectItem value="UTC">UTC</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="siteDescription">Descripción</Label>
                <Input
                  id="siteDescription"
                  value={settings.general.siteDescription}
                  onChange={(e) => updateSetting("general", "siteDescription", e.target.value)}
                  placeholder="Descripción corta de tu plataforma"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="b2b" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Configuración B2B</CardTitle>
              <CardDescription>Reglas específicas para venta mayorista</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Requerir Aprobación de Pedidos</Label>
                  <p className="text-sm text-muted-foreground">Los pedidos nuevos requieren aprobación manual</p>
                </div>
                <Switch
                  checked={settings.b2b.requireApproval}
                  onCheckedChange={(v) => updateSetting("b2b", "requireApproval", v)}
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <Label>Permitir Pedidos como Invitado</Label>
                  <p className="text-sm text-muted-foreground">Permitir compras sin registro previo</p>
                </div>
                <Switch
                  checked={settings.b2b.allowGuestOrders}
                  onCheckedChange={(v) => updateSetting("b2b", "allowGuestOrders", v)}
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <Label>Requerir MOQ (Cantidad Mínima)</Label>
                  <p className="text-sm text-muted-foreground">Aplicar cantidades mínimas de pedido</p>
                </div>
                <Switch
                  checked={settings.b2b.requireMOQ}
                  onCheckedChange={(v) => updateSetting("b2b", "requireMOQ", v)}
                />
              </div>
              <Separator />
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="defaultPaymentTerms">Plazo de Pago por Defecto (días)</Label>
                  <Input
                    id="defaultPaymentTerms"
                    type="number"
                    value={settings.b2b.defaultPaymentTerms}
                    onChange={(e) => updateSetting("b2b", "defaultPaymentTerms", parseInt(e.target.value))}
                    min="0"
                    max="365"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="minOrderAmount">Monto Mínimo de Pedido</Label>
                  <Input
                    id="minOrderAmount"
                    type="number"
                    value={settings.b2b.minOrderAmount}
                    onChange={(e) => updateSetting("b2b", "minOrderAmount", parseFloat(e.target.value))}
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Notificaciones por Email</CardTitle>
              <CardDescription>Configura qué eventos envían notificaciones</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { key: "orderEmail", label: "Nuevos Pedidos", desc: "Notificar cuando se recibe un pedido" },
                { key: "rfqEmail", label: "Nuevas RFQs", desc: "Notificar solicitudes de presupuesto" },
                { key: "quoteEmail", label: "Cotizaciones", desc: "Notificar cuando se envía una cotización" },
                { key: "lowStockEmail", label: "Stock Bajo", desc: "Alertas de inventario bajo" },
                { key: "weeklyReport", label: "Reporte Semanal", desc: "Resumen semanal de actividad" },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between">
                  <div>
                    <Label className="font-normal">{item.label}</Label>
                    <p className="text-sm text-muted-foreground">{item.desc}</p>
                  </div>
                  <Switch
                    checked={settings.notifications[item.key as keyof typeof settings.notifications]}
                    onCheckedChange={(v) => updateSetting("notifications", item.key as keyof typeof settings.notifications, v)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Integraciones</CardTitle>
              <CardDescription>Configura conexiones con servicios externos</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <h3 className="font-semibold">PayPal</h3>
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Habilitar PayPal</Label>
                    <p className="text-sm text-muted-foreground">Aceptar pagos con PayPal</p>
                  </div>
                  <Switch
                    checked={settings.integrations.paypalEnabled}
                    onCheckedChange={(v) => updateSetting("integrations", "paypalEnabled", v)}
                  />
                </div>
                <Separator />
                <div className="space-y-2">
                  <Label htmlFor="paypalClientId">Client ID</Label>
                  <Input
                    id="paypalClientId"
                    type="password"
                    value={settings.integrations.paypalClientId}
                    onChange={(e) => updateSetting("integrations", "paypalClientId", e.target.value)}
                    placeholder="Axxxxxxxxxxxx"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="paypalWebhookId">Webhook ID</Label>
                  <Input
                    id="paypalWebhookId"
                    value={settings.integrations.paypalWebhookId}
                    onChange={(e) => updateSetting("integrations", "paypalWebhookId", e.target.value)}
                    placeholder="WH-xxxxxxxxxxxx"
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="font-semibold">ERP / Webhook Personalizado</h3>
                <div className="space-y-2">
                  <Label htmlFor="erpWebhookUrl">URL del Webhook</Label>
                  <Input
                    id="erpWebhookUrl"
                    value={settings.integrations.erpWebhookUrl}
                    onChange={(e) => updateSetting("integrations", "erpWebhookUrl", e.target.value)}
                    placeholder="https://tu-erp.com/webhook"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="erpWebhookSecret">Secreto del Webhook</Label>
                  <Input
                    id="erpWebhookSecret"
                    type="password"
                    value={settings.integrations.erpWebhookSecret}
                    onChange={(e) => updateSetting("integrations", "erpWebhookSecret", e.target.value)}
                    placeholder="Secreto para firmar eventos"
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  Eventos enviados: order.created, order.approved, order.paid, order.shipped, order.delivered, order.cancelled, rfq.created, quote.created
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end">
        <Button onClick={handleSave} loading={loading} size="lg">
          <Save className="mr-2 h-4 w-4" />
          Guardar Cambios
        </Button>
      </div>
    </div>
  );
}