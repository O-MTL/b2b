import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function TermsPage() {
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
            <CardTitle className="text-3xl">Términos y Condiciones B2B</CardTitle>
            <p className="text-sm text-muted-foreground">Última actualización: Diciembre 2026</p>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">1. Uso de la Plataforma</h2>
              <p>
                Esta plataforma está destinada exclusivamente a operaciones comerciales mayoristas
                (B2B) entre empresas registradas. Al crear una cuenta, confirmas que actúas en
                representación autorizada de tu organización.
              </p>
            </section>
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                2. Precios, MOQ y Cotizaciones
              </h2>
              <p>
                Los precios mostrados corresponden a la lista asignada a tu empresa o a precios
                personalizados vigentes. Los pedidos están sujetos a las cantidades mínimas de
                compra (MOQ) y disponibilidad de inventario. Las cotizaciones (RFQ) tienen validez
                hasta la fecha indicada en cada documento.
              </p>
            </section>
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">3. Pagos y Crédito</h2>
              <p>
                Los pedidos pueden abonarse mediante PayPal, transferencia bancaria o crédito
                empresarial sujeto al límite y plazo asignado a la cuenta comercial.
              </p>
            </section>
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">4. Envíos y Devoluciones</h2>
              <p>
                Los despachos se realizan a la dirección seleccionada al momento de confirmar el
                pedido. Cualquier incidencia de transporte o defecto de fabricación deberá
                notificarse dentro de los primeros 5 días hábiles posteriores a la recepción.
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
