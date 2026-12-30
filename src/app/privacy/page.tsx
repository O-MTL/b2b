import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-muted/30 py-12 px-4">
      <div className="container mx-auto max-w-3xl space-y-6">
        <Button asChild variant="ghost" className="-ml-3">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver al inicio
          </Link>
        </Button>

        <Card>
          <CardHeader>
            <CardTitle className="text-3xl">Política de Privacidad</CardTitle>
            <p className="text-sm text-muted-foreground">Última actualización: Diciembre 2026</p>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">1. Datos Recopilados</h2>
              <p>
                Recopilamos únicamente la información necesaria para operar cuentas empresariales:
                nombre de contacto, correo electrónico, datos fiscales (RFC/NIF/CUIT), direcciones de
                facturación y envío, e historial de pedidos y cotizaciones.
              </p>
            </section>
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">2. Uso de la Información</h2>
              <p>
                Utilizamos tus datos para procesar pedidos, emitir facturas, gestionar solicitudes
                de presupuesto (RFQ), enviar notificaciones operativas y mantener la seguridad de tu
                cuenta.
              </p>
            </section>
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">3. Seguridad y Almacenamiento</h2>
              <p>
                La autenticación y base de datos operan bajo cifrado en tránsito y políticas de
                control de acceso por fila (RLS). Los pagos online con PayPal son procesados
                directamente por PayPal; no almacenamos números de tarjeta.
              </p>
            </section>
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">4. Derechos del Usuario</h2>
              <p>
                Puedes actualizar tus datos personales, datos empresariales y preferencias de
                notificación en cualquier momento desde la sección{" "}
                <Link href="/account" className="text-primary hover:underline">
                  Mi Cuenta
                </Link>
                .
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
