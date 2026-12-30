import Link from "next/link";
import { Building2, Package, FileText, DollarSign, Users, Shield, ArrowRight, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const features = [
  {
    icon: Building2,
    title: "Multi-Empresa",
    description: "Gestiona múltiples clientes empresariales con cuentas separadas, roles y permisos personalizados.",
  },
  {
    icon: Package,
    title: "Catálogo B2B",
    description: "Catálogo privado con visibilidad controlada, precios por volumen y listas de precios personalizadas.",
  },
  {
    icon: FileText,
    title: "RFQ & Cotizaciones",
    description: "Sistema completo de solicitud de presupuesto (RFQ) con flujo de cotización y negociación.",
  },
  {
    icon: DollarSign,
    title: "Precios Dinámicos",
    description: "Precios por escalas de volumen, listas de precio por cliente y precios personalizados negociados.",
  },
  {
    icon: Users,
    title: "Multi-Usuario",
    description: "Cada empresa puede tener múltiples compradores con roles: admin, manager, buyer, viewer.",
  },
  {
    icon: Shield,
    title: "Pagos Seguros",
    description: "Integración con PayPal para pagos online, transferencia bancaria y cuenta corriente.",
  },
];

const stats = [
  { value: "500+", label: "Empresas Registradas" },
  { value: "10K+", label: "Productos en Catálogo" },
  { value: "50K+", label: "Pedidos Procesados" },
  { value: "99.9%", label: "Uptime Garantizado" },
];

export default function HomePage() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-primary/5 via-background to-background py-20 lg:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary mb-6">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
              </span>
              Nueva versión 2.0 - Panel Admin Rediseñado
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl mb-6">
              Plataforma B2B Mayorista
              <br />
              <span className="text-primary">Completa y Escalable</span>
            </h1>
            <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
              Gestiona tu negocio mayorista con catálogos personalizados, RFQ, cotizaciones, 
              precios por volumen y multi-empresa. Todo integrado con PayPal y listo para producción.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="lg" className="w-full sm:w-auto" asChild>
                <Link href="/auth/register">
                  <span>Comenzar Gratis</span>
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Link href="/demo">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  Ver Demo
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-16 border-y">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat) => (
              <div key={stat.label} className="text-center">
                <div className="text-3xl font-bold text-primary sm:text-4xl">{stat.value}</div>
                <div className="text-sm text-muted-foreground mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Diseñado para <span className="text-primary">B2B Mayorista</span>
            </h2>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
              Funcionalidades específicas para venta al por mayor: gestión de cuentas empresariales, 
              precios negociados, flujo de cotizaciones y pedidos mínimos.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => (
              <Card key={feature.title} className="h-full transition-shadow hover:shadow-lg">
                <CardHeader>
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 mb-4">
                    <feature.icon className="h-6 w-6 text-primary" />
                  </div>
                  <CardTitle>{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* B2B Specific Features */}
      <section className="py-20 bg-muted/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-foreground mb-6">
                Funcionalidades B2B Avanzadas
              </h2>
              <div className="space-y-4">
                {[
                  "Listas de precios personalizadas por cliente/empresa",
                  "Precios por escalas de volumen (1-10, 11-50, 51+ unidades)",
                  "Pedidos mínimos (MOQ) por producto y empaque",
                  "Catálogo privado con acceso solo para clientes registrados",
                  "Solicitud de presupuesto (RFQ) con flujo de negociación",
                  "Cotizaciones con validez, términos y conversión a pedido",
                  "Cuentas corrientes con límite de crédito y plazos de pago",
                  "Facturación automática y webhooks para ERP",
                ].map((feature) => (
                  <div key={feature} className="flex items-start gap-3">
                    <CheckCircle className="h-5 w-5 text-success flex-shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">{feature}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative">
              <div className="aspect-video rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center">
                <div className="text-center p-8">
                  <Package className="h-16 w-16 text-primary/50 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-foreground mb-2">Dashboard B2B</h3>
                  <p className="text-muted-foreground">Panel administrativo completo con métricas en tiempo real</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tech Stack */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground mb-4">Stack Tecnológico Moderno</h2>
          <p className="text-muted-foreground mb-12 max-w-2xl mx-auto">
            Construido con las mejores tecnologías para rendimiento, escalabilidad y experiencia de desarrollador.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 text-muted-foreground/70">
            {[
              { name: "Next.js 15", icon: "▲" },
              { name: "TypeScript", icon: "TS" },
              { name: "Supabase", icon: "S" },
              { name: "Tailwind CSS", icon: "TW" },
              { name: "PayPal SDK", icon: "$" },
              { name: "Radix UI", icon: "R" },
              { name: "React Hook Form", icon: "RHF" },
              { name: "Zod", icon: "Z" },
            ].map((tech) => (
              <span key={tech.name} className="px-4 py-2 rounded-lg bg-muted border border-border text-sm font-medium">
                {tech.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold tracking-tight mb-4">¿Listo para digitalizar tu mayorista?</h2>
          <p className="text-primary-foreground/80 mb-8 text-lg">
            Configura tu plataforma B2B en minutos. Importa tu catálogo, invita a tus clientes 
            y empieza a recibir pedidos online hoy mismo.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" variant="secondary" className="w-full sm:w-auto" asChild>
              <Link href="/auth/register">
                <span>Crear Cuenta Gratis</span>
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Link href="/contact">
              <Button size="lg" variant="outline" className="w-full sm:w-auto border-primary-foreground/30 hover:bg-primary-foreground/10">
                Contactar Ventas
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <h3 className="font-semibold mb-4">B2B Wholesale</h3>
              <p className="text-sm text-muted-foreground">
                Plataforma completa para gestión mayorista B2B con catálogos personalizados, 
                RFQ, cotizaciones y pagos integrados.
              </p>
            </div>
            <div>
              <h4 className="font-medium mb-4">Producto</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/features" className="hover:text-foreground">Características</Link></li>
                <li><Link href="/pricing" className="hover:text-foreground">Precios</Link></li>
                <li><Link href="/demo" className="hover:text-foreground">Demo</Link></li>
                <li><Link href="/docs" className="hover:text-foreground">Documentación</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium mb-4">Empresa</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/about" className="hover:text-foreground">Nosotros</Link></li>
                <li><Link href="/blog" className="hover:text-foreground">Blog</Link></li>
                <li><Link href="/careers" className="hover:text-foreground">Empleos</Link></li>
                <li><Link href="/contact" className="hover:text-foreground">Contacto</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium mb-4">Legal</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/privacy" className="hover:text-foreground">Privacidad</Link></li>
                <li><Link href="/terms" className="hover:text-foreground">Términos</Link></li>
                <li><Link href="/cookies" className="hover:text-foreground">Cookies</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-8 border-t pt-8 text-center text-sm text-muted-foreground">
            © 2024 B2B Wholesale. Todos los derechos reservados.
          </div>
        </div>
      </footer>
    </div>
  );
}