"use client";

import { useState } from "react";
import { Package, ShoppingCart, FileText, DollarSign, Building2, Users, Tag, AlertTriangle, Eye, ChevronLeft, ChevronRight, Minus, Plus, Search, Filter, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency, formatNumber } from "@/lib/utils";

const mockProducts = [
  {
    id: "1",
    sku: "HERR-001",
    name: "Taladro Percutor Industrial 850W",
    short_description: "Taladro percutor profesional con 2 velocidades y 16 posiciones de torque",
    description: "Taladro percutor industrial de alta potencia para trabajos pesados. Incluye maletín, brocas y accesorios.",
    base_price: 189.99,
    compare_at_price: 229.99,
    moq: 5,
    moq_unit: "unidades",
    packaging_qty: 1,
    track_inventory: true,
    stock_quantity: 45,
    low_stock_threshold: 10,
    category: { name: "Herramientas Eléctricas" },
    images: [{ url: "", alt: "Taladro" }],
    effective_price: 189.99,
    has_variants: false,
    variants: []
  },
  {
    id: "2",
    sku: "FERR-025",
    name: "Juego de Llaves Combinadas 12pzs (8-19mm)",
    short_description: "Juego de llaves combinadas métricas en acero cromo vanadio",
    description: "Set profesional de 12 llaves combinadas medidas 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19mm. Acero Cr-V con acabado cromado.",
    base_price: 89.50,
    compare_at_price: 109.00,
    moq: 3,
    moq_unit: "sets",
    packaging_qty: 1,
    track_inventory: true,
    stock_quantity: 28,
    low_stock_threshold: 5,
    category: { name: "Herramientas Manuales" },
    images: [{ url: "", alt: "Llaves" }],
    effective_price: 89.50,
    has_variants: false,
    variants: []
  },
  {
    id: "3",
    sku: "SEG-100",
    name: "Casco de Seguridad Tipo II - Clase G",
    short_description: "Casco industrial con barbiquejo y ranuras para accesorios",
    description: "Casco de seguridad certificado ANSI Z89.1. Polietileno de alta densidad, suspensión de 4 puntos, ranuras para orejeras y visera.",
    base_price: 24.99,
    moq: 20,
    moq_unit: "unidades",
    packaging_qty: 10,
    track_inventory: true,
    stock_quantity: 150,
    low_stock_threshold: 30,
    category: { name: "Seguridad Industrial" },
    images: [{ url: "", alt: "Casco" }],
    effective_price: 24.99,
    has_variants: true,
    variants: [
      { id: "v1", name: "Blanco", sku: "SEG-100-W", attributes: { Color: "Blanco" }, base_price: 24.99, stock_quantity: 50 },
      { id: "v2", name: "Amarillo", sku: "SEG-100-Y", attributes: { Color: "Amarillo" }, base_price: 24.99, stock_quantity: 45 },
      { id: "v3", name: "Azul", sku: "SEG-100-B", attributes: { Color: "Azul" }, base_price: 24.99, stock_quantity: 55 },
    ]
  },
  {
    id: "4",
    sku: "PLOM-050",
    name: "Tubería PVC 4\" x 6m Schedule 40",
    short_description: "Tubería PVC para agua presión, junta elástica",
    description: "Tubería PVC Schedule 40 diámetro 4 pulgadas, longitud 6 metros. Para conducción de agua a presión. Junta elástica integrada.",
    base_price: 42.00,
    moq: 10,
    moq_unit: "unidades",
    packaging_qty: 1,
    track_inventory: true,
    stock_quantity: 8,
    low_stock_threshold: 15,
    category: { name: "Plomería" },
    images: [{ url: "", alt: "Tubería PVC" }],
    effective_price: 42.00,
    has_variants: false,
    variants: []
  },
  {
    id: "5",
    sku: "ELEC-200",
    name: "Cable THHN/THWN 12 AWG - Rollo 100m",
    short_description: "Cable de cobre suave, aislamiento PVC/Nylon, 600V",
    description: "Cable THHN/THWN calibre 12 AWG, rollo de 100 metros. Conductor de cobre suave, aislamiento PVC con cubierta de nylon. 600V, 90°C.",
    base_price: 156.00,
    moq: 2,
    moq_unit: "rollos",
    packaging_qty: 1,
    track_inventory: true,
    stock_quantity: 12,
    low_stock_threshold: 3,
    category: { name: "Electricidad" },
    images: [{ url: "", alt: "Cable THHN" }],
    effective_price: 156.00,
    has_variants: false,
    variants: []
  },
  {
    id: "6",
    sku: "CONS-300",
    name: "Cemento Portland Tipo I - Bulto 42.5kg",
    short_description: "Cemento gris para concreto estructural y obra general",
    description: "Cemento Portland Tipo I, resistencia 42.5 MPa. Bulto de 42.5 kg. Ideal para concreto estructural, morteros, estucos y obra en general.",
    base_price: 8.50,
    compare_at_price: 9.20,
    moq: 50,
    moq_unit: "bultos",
    packaging_qty: 1,
    track_inventory: true,
    stock_quantity: 500,
    low_stock_threshold: 100,
    category: { name: "Construcción" },
    images: [{ url: "", alt: "Cemento" }],
    effective_price: 8.50,
    has_variants: false,
    variants: []
  },
];

const mockPriceLists = [
  { name: "Lista Pública", type: "standard", products: 1250, companies: 0 },
  { name: "Mayorista Nivel 1", type: "volume", products: 1250, companies: 12 },
  { name: "Mayorista Nivel 2", type: "volume", products: 1250, companies: 8 },
  { name: "Distribuidor Exclusivo", type: "custom", products: 1250, companies: 3 },
  { name: "Promoción Verano 2024", type: "promotional", products: 45, companies: 25 },
];

const mockCompanies = [
  { name: "Ferretería El Tornillo SA", trade_name: "El Tornillo", status: "active", credit_limit: 50000, terms: 30, orders: 145 },
  { name: "Distribuidora Norte SRL", trade_name: "Distribuidora Norte", status: "active", credit_limit: 100000, terms: 45, orders: 89 },
  { name: "Construcciones y Materiales SA", trade_name: "Conymat", status: "active", credit_limit: 200000, terms: 60, orders: 234 },
  { name: "Electricidad Industrial del Sur", trade_name: "EISUR", status: "pending", credit_limit: 75000, terms: 30, orders: 12 },
  { name: "Plomería y Gas Central", trade_name: "PlomGas", status: "active", credit_limit: 30000, terms: 15, orders: 67 },
];

const mockOrders = [
  { number: "ORD-2024-001234", company: "Ferretería El Tornillo SA", date: "2024-01-15", total: 2450.00, status: "delivered", payment: "paid" },
  { number: "ORD-2024-001235", company: "Distribuidora Norte SRL", date: "2024-01-16", total: 890.50, status: "shipped", payment: "paid" },
  { number: "ORD-2024-001236", company: "Construcciones y Materiales SA", date: "2024-01-17", total: 15600.00, status: "approved", payment: "pending" },
  { number: "ORD-2024-001237", company: "Plomería y Gas Central", date: "2024-01-18", total: 456.80, status: "pending_approval", payment: "pending" },
  { number: "ORD-2024-001238", company: "Electricidad Industrial del Sur", date: "2024-01-19", total: 3200.00, status: "processing", payment: "paid" },
];

const mockRFQs = [
  { number: "RFQ-2024-000123", company: "Nueva Ferretería SA", date: "2024-01-15", items: 8, priority: "high", status: "open", assigned: "Juan Pérez" },
  { number: "RFQ-2024-000124", company: "Distribuidora Oeste", date: "2024-01-16", items: 15, priority: "normal", status: "quoted", assigned: "María López" },
  { number: "RFQ-2024-000125", company: "Constructora del Valle", date: "2024-01-17", items: 3, priority: "urgent", status: "open", assigned: "Sin asignar" },
];

export function DemoClient() {
  const [activeTab, setActiveTab] = useState("catalog");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<typeof mockProducts[0] | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  const [quantity, setQuantity] = useState(1);

  const filteredProducts = mockProducts.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) || 
                          p.sku.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = !categoryFilter || p.category.name === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const categories = [...new Set(mockProducts.map(p => p.category.name))];

  const statusConfig: Record<string, { variant: "default" | "success" | "warning" | "destructive" | "info" }> = {
    delivered: { variant: "success" },
    shipped: { variant: "info" },
    approved: { variant: "info" },
    pending_approval: { variant: "warning" },
    processing: { variant: "default" },
    paid: { variant: "success" },
    open: { variant: "warning" },
    quoted: { variant: "info" },
    active: { variant: "success" },
    pending: { variant: "warning" },
  };

  const handleAddToCart = (product: typeof mockProducts[0]) => {
    alert(`✅ Demo: "${product.name}" agregado al carrito (${quantity} x ${product.moq_unit})`);
  };

  return (
    <div className="min-h-screen">
      {/* Hero Demo */}
      <section className="bg-gradient-to-b from-primary/5 via-background to-background py-12 lg:py-20">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-3xl text-center mb-12">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary mb-6">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
              </span>
              Modo Demo - Datos de ejemplo
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl mb-4">
              Explora la Plataforma B2B
            </h1>
            <p className="text-lg text-muted-foreground mb-8">
              Navega por el catálogo, simula pedidos, crea RFQs y cotizaciones. 
              Los precios se ajustan según tu empresa (si estás logueado).
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="lg" asChild>
                <a href="/auth/register">
                  <span>Crear Cuenta Real</span>
                </a>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href="/catalog">Ver Catálogo Completo</a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Demo Tabs */}
      <div className="container mx-auto px-4 pb-16">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5 mb-8">
            <TabsTrigger value="catalog">🛍️ Catálogo</TabsTrigger>
            <TabsTrigger value="pricing">💰 Precios B2B</TabsTrigger>
            <TabsTrigger value="orders">📦 Pedidos</TabsTrigger>
            <TabsTrigger value="rfqs">📋 RFQs</TabsTrigger>
            <TabsTrigger value="admin">⚙️ Admin</TabsTrigger>
          </TabsList>

          {/* CATALOG TAB */}
          <TabsContent value="catalog" className="space-y-6">
            <div className="flex flex-col lg:flex-row gap-8">
              <aside className="lg:w-64 flex-shrink-0">
                <Card>
                  <CardContent className="pt-6">
                    <div className="space-y-6">
                      <div className="space-y-2">
                        <label className="font-medium">Buscar productos</label>
                        <Input
                          placeholder="Buscar..."
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          leftIcon={<Search className="h-4 w-4" />}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="font-medium">Categoría</label>
                        <select
                          value={categoryFilter}
                          onChange={(e) => setCategoryFilter(e.target.value)}
                          className="flex h-10 w-full items-center px-3 text-sm border border-input bg-background rounded-md"
                        >
                          <option value="">Todas</option>
                          {categories.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </aside>

              <div className="flex-1">
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {filteredProducts.map(product => (
                    <ProductDemoCard
                      key={product.id}
                      product={product}
                      onClick={() => setSelectedProduct(product)}
                    />
                  ))}
                </div>

                {filteredProducts.length === 0 && (
                  <Card className="text-center py-12">
                    <CardContent>
                      <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No se encontraron productos</p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>

            {/* Product Modal */}
            {selectedProduct && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
                <div className="bg-background rounded-xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
                  <ProductDetailModal
                    product={selectedProduct}
                    onClose={() => setSelectedProduct(null)}
                    quantity={quantity}
                    setQuantity={setQuantity}
                    selectedVariant={selectedVariant}
                    setSelectedVariant={setSelectedVariant}
                    onAddToCart={handleAddToCart}
                  />
                </div>
              </div>
            )}
          </TabsContent>

          {/* PRICING TAB */}
          <TabsContent value="pricing" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>Cómo funcionan los precios B2B</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                    <h4 className="font-medium text-primary mb-2">1. Precio Base (Público)</h4>
                    <p className="text-sm text-muted-foreground">Visible para todos. Precio de lista sin descuentos.</p>
                  </div>
                  <div className="p-4 rounded-lg bg-info/5 border border-info/20">
                    <h4 className="font-medium text-info mb-2">2. Listas de Precio por Volumen</h4>
                    <p className="text-sm text-muted-foreground">Escalas automáticas: 1-10 uds, 11-50 uds, 51+ uds. Se aplica la mejor.</p>
                  </div>
                  <div className="p-4 rounded-lg bg-warning/5 border border-warning/20">
                    <h4 className="font-medium text-warning mb-2">3. Lista Personalizada por Empresa</h4>
                    <p className="text-sm text-muted-foreground">Precios negociados específicamente para cada cliente.</p>
                  </div>
                  <div className="p-4 rounded-lg bg-success/5 border border-success/20">
                    <h4 className="font-medium text-success mb-2">4. Precio Efectivo = El Mejor</h4>
                    <p className="text-sm text-muted-foreground">El sistema calcula automáticamente el menor precio aplicable.</p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Listas de Precio Configuradas</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nombre</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead className="text-right">Productos</TableHead>
                        <TableHead className="text-right">Empresas</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {mockPriceLists.map((list, i) => (
                        <TableRow key={i}>
                          <TableCell>{list.name}</TableCell>
                          <TableCell><Badge variant={list.type === "standard" ? "default" : list.type === "volume" ? "info" : list.type === "custom" ? "warning" : "success"}>{list.type}</Badge></TableCell>
                          <TableCell className="text-right">{list.products}</TableCell>
                          <TableCell className="text-right">{list.companies}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Ejemplo: Taladro 850W</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="p-3 rounded-lg border">
                    <div className="flex justify-between">
                      <span>Público (1-4 uds)</span>
                      <span className="font-bold">{formatCurrency(189.99)}</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border bg-info/5">
                    <div className="flex justify-between">
                      <span>Mayorista Nivel 1 (5-19 uds)</span>
                      <span className="font-bold text-info">{formatCurrency(175.00)}</span>
                    </div>
                    <div className="text-xs text-muted-foreground ml-2">-7.9%</div>
                  </div>
                  <div className="p-3 rounded-lg border bg-warning/5">
                    <div className="flex justify-between">
                      <span>Mayorista Nivel 2 (20+ uds)</span>
                      <span className="font-bold text-warning">{formatCurrency(159.00)}</span>
                    </div>
                    <div className="text-xs text-muted-foreground ml-2">-16.3%</div>
                  </div>
                  <div className="p-3 rounded-lg border bg-success/5">
                    <div className="flex justify-between">
                      <span>Distribuidor Exclusivo (negociado)</span>
                      <span className="font-bold text-success">{formatCurrency(145.00)}</span>
                    </div>
                    <div className="text-xs text-muted-foreground ml-2">-23.7%</div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ORDERS TAB */}
          <TabsContent value="orders" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Pedidos Recientes (Demo)</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pedido</TableHead>
                      <TableHead>Empresa</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Pago</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mockOrders.map((order, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-mono font-medium">{order.number}</TableCell>
                        <TableCell>{order.company}</TableCell>
                        <TableCell>{order.date}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(order.total)}</TableCell>
                        <TableCell><Badge variant={statusConfig[order.status].variant}>{order.status.replace("_", " ")}</Badge></TableCell>
                        <TableCell><Badge variant={statusConfig[order.payment].variant}>{order.payment}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Flujo de Estados del Pedido</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default">draft</Badge>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  <Badge variant="warning">pending_approval</Badge>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  <Badge variant="info">approved</Badge>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  <Badge variant="default">processing</Badge>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  <Badge variant="info">shipped</Badge>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  <Badge variant="success">delivered</Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-4">
                  Los pedidos B2B requieren aprobación. El cliente ve "pending_approval" hasta que admin aprueba.
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* RFQS TAB */}
          <TabsContent value="rfqs" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Solicitudes de Presupuesto (RFQ)</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>RFQ</TableHead>
                      <TableHead>Empresa</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Prioridad</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Asignado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mockRFQs.map((rfq, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-mono font-medium">{rfq.number}</TableCell>
                        <TableCell>{rfq.company}</TableCell>
                        <TableCell>{rfq.date}</TableCell>
                        <TableCell>{rfq.items} productos</TableCell>
                        <TableCell><Badge variant={rfq.priority === "urgent" ? "destructive" : rfq.priority === "high" ? "warning" : "default"}>{rfq.priority}</Badge></TableCell>
                        <TableCell><Badge variant={statusConfig[rfq.status].variant}>{rfq.status}</Badge></TableCell>
                        <TableCell>{rfq.assigned}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Flujo RFQ → Cotización → Pedido</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-lg border">
                    <h4 className="font-medium mb-2">1. Cliente crea RFQ</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Selecciona productos y cantidades</li>
                      <li>• Opcional: precio objetivo</li>
                      <li>• Define prioridad y vigencia</li>
                    </ul>
                  </div>
                  <div className="p-4 rounded-lg border bg-info/5">
                    <h4 className="font-medium mb-2">2. Vendedor cotiza</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Asigna vendedor responsable</li>
                      <li>• Define precios y plazos</li>
                      <li>• Envía cotización formal</li>
                    </ul>
                  </div>
                  <div className="p-4 rounded-lg border bg-success/5">
                    <h4 className="font-medium mb-2">3. Cliente acepta → Pedido</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Ve cotización en portal</li>
                      <li>• Acepta → Auto-crea pedido</li>
                      <li>• Paga con PayPal / Cuenta corriente</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ADMIN TAB */}
          <TabsContent value="admin" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Panel de Administración</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <StatCard title="Empresas" value="5" icon={Building2} color="primary" />
                  <StatCard title="Productos" value="6" icon={Package} color="success" />
                  <StatCard title="Pedidos" value="5" icon={ShoppingCart} color="warning" />
                  <StatCard title="RFQs" value="3" icon={FileText} color="info" />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle>Empresas Registradas</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Empresa</TableHead>
                            <TableHead>Estado</TableHead>
                            <TableHead className="text-right">Límite Crédito</TableHead>
                            <TableHead>Plazo</TableHead>
                            <TableHead>Pedidos</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {mockCompanies.map((c, i) => (
                            <TableRow key={i}>
                              <TableCell>
                                <p className="font-medium">{c.trade_name}</p>
                                <p className="text-xs text-muted-foreground">{c.name}</p>
                              </TableCell>
                              <TableCell><Badge variant={statusConfig[c.status].variant}>{c.status}</Badge></TableCell>
                              <TableCell className="text-right">{formatCurrency(c.credit_limit)}</TableCell>
                              <TableCell>{c.terms} días</TableCell>
                              <TableCell>{c.orders}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Módulos Admin Disponibles</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {[
                        { name: "📊 Dashboard", desc: "Métricas, gráficos, stock bajo" },
                        { name: "🏢 Empresas", desc: "CRUD, usuarios, listas precio" },
                        { name: "📦 Productos", desc: "Catálogo, variantes, stock, MOQ" },
                        { name: "📋 Pedidos", desc: "Aprobar, procesar, enviar, facturar" },
                        { name: "📄 RFQs", desc: "Asignar vendedores, responder" },
                        { name: "💰 Cotizaciones", desc: "Crear, enviar, convertir a pedido" },
                        { name: "🏷️ Listas de Precio", desc: "Volumen, promocional, personalizada" },
                        { name: "💵 Precios Personalizados", desc: "Negociados por empresa-producto" },
                        { name: "👥 Usuarios", desc: "Roles, permisos, invitaciones" },
                        { name: "⚙️ Configuración", desc: "General, B2B, notificaciones, ERP" },
                      ].map((m, i) => (
                        <div key={i} className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent">
                          <span className="text-sm">{m.name}</span>
                          <span className="text-xs text-muted-foreground">{m.desc}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function ProductDemoCard({ product, onClick }: { product: typeof mockProducts[0]; onClick: () => void }) {
  const showPrice = product.effective_price !== undefined;
  const isLowStock = product.track_inventory && product.stock_quantity <= product.low_stock_threshold && product.stock_quantity > 0;
  const isOutOfStock = product.track_inventory && product.stock_quantity <= 0;

  return (
    <Card className="h-full transition-shadow hover:shadow-lg cursor-pointer" onClick={onClick}>
      <div className="relative aspect-square overflow-hidden bg-muted flex items-center justify-center">
        <Package className="h-16 w-16 text-muted-foreground/50" />
        {isOutOfStock && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <Badge variant="destructive" className="text-lg">Agotado</Badge>
          </div>
        )}
        {isLowStock && (
          <div className="absolute top-2 right-2">
            <Badge variant="warning"><AlertTriangle className="mr-1 h-3 w-3" />Stock Bajo</Badge>
          </div>
        )}
        {product.compare_at_price && product.effective_price! < product.compare_at_price && (
          <div className="absolute top-2 left-2">
            <Badge variant="success">-{Math.round((1 - product.effective_price! / product.compare_at_price!) * 100)}%</Badge>
          </div>
        )}
      </div>
      <CardContent className="p-4">
        <Badge variant="secondary" className="mb-2 text-xs">{product.category.name}</Badge>
        <h3 className="font-medium text-lg mb-1 line-clamp-1">{product.name}</h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{product.short_description}</p>
        <div className="flex items-center justify-between">
          <div>
            {showPrice ? (
              <>
                <span className="text-xl font-bold">{formatCurrency(product.effective_price!)}</span>
                {product.compare_at_price && product.effective_price! < product.compare_at_price && (
                  <span className="ml-2 text-sm text-muted-foreground line-through">{formatCurrency(product.compare_at_price)}</span>
                )}
              </>
            ) : (
              <span className="text-xl font-bold text-muted-foreground">Inicia sesión</span>
            )}
          </div>
          <span className="text-xs text-muted-foreground">MOQ: {product.moq} {product.moq_unit}</span>
        </div>
      </CardContent>
      <CardFooter className="p-4 pt-0">
        <Button className="w-full" disabled={isOutOfStock || !product.track_inventory && false} onClick={(e) => { e.stopPropagation(); onClick(); }}>
          {showPrice ? "Ver Detalle" : "Ver Precio"}
        </Button>
      </CardFooter>
    </Card>
  );
}

function ProductDetailModal({ product, onClose, quantity, setQuantity, selectedVariant, setSelectedVariant, onAddToCart }: {
  product: typeof mockProducts[0];
  onClose: () => void;
  quantity: number;
  setQuantity: (q: number) => void;
  selectedVariant: any;
  setSelectedVariant: (v: any) => void;
  onAddToCart: (p: typeof mockProducts[0]) => void;
}) {
  const showPrice = product.effective_price !== undefined;
  const effectivePrice = product.effective_price ?? product.base_price;
  const images = product.images?.length ? product.images : [{ url: "", alt: product.name }];
  const hasVariants = product.has_variants && product.variants && product.variants.length > 0;
  const isOutOfStock = (selectedVariant?.stock_quantity ?? product.stock_quantity ?? 0) <= 0 && (selectedVariant?.track_inventory ?? product.track_inventory);
  const isLowStock = (selectedVariant?.stock_quantity ?? product.stock_quantity ?? 0) <= (selectedVariant?.low_stock_threshold ?? product.low_stock_threshold) && (selectedVariant?.stock_quantity ?? product.stock_quantity ?? 0) > 0 && (selectedVariant?.track_inventory ?? product.track_inventory);

  const handleQuantityChange = (delta: number) => {
    const newQty = quantity + delta;
    const minQty = selectedVariant?.moq || product.moq || 1;
    const maxQty = selectedVariant?.stock_quantity ?? product.stock_quantity ?? 999;
    if (newQty >= minQty && newQty <= maxQty) setQuantity(newQty);
  };

  return (
    <div>
      <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-background z-10">
        <h2 className="text-xl font-bold">{product.name}</h2>
        <button onClick={onClose} className="p-2 rounded-lg hover:bg-accent transition-colors">✕</button>
      </div>

      <div className="p-4 lg:p-8">
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Images */}
          <div className="space-y-4">
            <div className="aspect-video lg:aspect-square rounded-lg bg-muted overflow-hidden relative flex items-center justify-center">
              <Package className="h-24 w-24 text-muted-foreground/50" />
              {isOutOfStock && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <Badge variant="destructive" className="text-lg px-4 py-2">Agotado</Badge>
                </div>
              )}
            </div>
          </div>

          {/* Info */}
          <div className="space-y-6">
            <div>
              <Badge variant="secondary" className="mb-2">{product.category.name}</Badge>
              <h1 className="text-3xl font-bold tracking-tight mb-2">{product.name}</h1>
              <p className="text-muted-foreground text-sm">SKU: {product.sku} {product.moq > 1 && `· MOQ: ${product.moq} ${product.moq_unit}`}</p>
            </div>

            <div className="space-y-4 border-t pt-4">
              <div className="flex items-baseline gap-4 flex-wrap">
                {showPrice ? (
                  <>
                    <span className="text-3xl font-bold">{formatCurrency(effectivePrice)}</span>
                    {product.compare_at_price && effectivePrice < product.compare_at_price && (
                      <>
                        <span className="text-xl text-muted-foreground line-through">{formatCurrency(product.compare_at_price)}</span>
                        <Badge variant="success">Ahorra {Math.round(((product.compare_at_price - effectivePrice) / product.compare_at_price) * 100)}%</Badge>
                      </>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="text-3xl font-bold text-muted-foreground">Inicia sesión para ver precios</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                {product.track_inventory && (
                  <>
                    {isOutOfStock && <Badge variant="destructive"><AlertTriangle className="mr-1 h-3 w-3" />Agotado</Badge>}
                    {isLowStock && !isOutOfStock && <Badge variant="warning"><AlertTriangle className="mr-1 h-3 w-3" />Quedan {product.stock_quantity} unidades</Badge>}
                    {!isOutOfStock && !isLowStock && <Badge variant="success"><Package className="mr-1 h-3 w-3" />En Stock: {formatNumber(product.stock_quantity)}</Badge>}
                  </>
                )}
                <span>Empaque: {product.packaging_qty} unidades por {product.moq_unit}</span>
              </div>
            </div>

            {showPrice && (
              <div className="space-y-4 border-t pt-4">
                <div className="flex items-center gap-4">
                  <label className="text-sm font-medium">Cantidad</label>
                  <div className="flex items-center border rounded">
                    <button onClick={() => handleQuantityChange(-1)} disabled={quantity <= (selectedVariant?.moq || product.moq || 1)} className="p-2 hover:bg-accent transition-colors">−</button>
                    <input type="number" value={quantity} onChange={(e) => {
                      const val = parseInt(e.target.value);
                      const min = selectedVariant?.moq || product.moq || 1;
                      const max = selectedVariant?.stock_quantity ?? product.stock_quantity ?? 999;
                      if (!isNaN(val) && val >= min && val <= max) setQuantity(val);
                    }} className="w-16 text-center border-none focus:outline-none bg-transparent" min={selectedVariant?.moq || product.moq || 1} max={selectedVariant?.stock_quantity ?? product.stock_quantity ?? 999} />
                    <button onClick={() => handleQuantityChange(1)} disabled={selectedVariant?.stock_quantity !== undefined && quantity >= selectedVariant.stock_quantity} className="p-2 hover:bg-accent transition-colors">+</button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button className="flex-1 sm:flex-none" size="lg" onClick={() => onAddToCart(product)} disabled={isOutOfStock}>
                    🛒 Agregar al Carrito ({quantity} × {product.moq_unit})
                  </Button>
                  <Button variant="outline" className="flex-1 sm:flex-none" size="lg">
                    📋 Solicitar Cotización
                  </Button>
                </div>
              </div>
            )}

            {/* Variant Selector */}
            {hasVariants && product.variants && product.variants.length > 0 && (
              <div className="space-y-4 border-t pt-4">
                <h3 className="text-lg font-medium">Variantes Disponibles</h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {product.variants.map((variant) => {
                    const variantOutOfStock = product.track_inventory && variant.stock_quantity <= 0;
                    const variantLowStock =
                      product.track_inventory &&
                      variant.stock_quantity <= product.low_stock_threshold &&
                      variant.stock_quantity > 0;
                    return (
                      <div
                        key={variant.id}
                        className={`relative cursor-pointer p-4 rounded-lg border transition-all ${selectedVariant?.id === variant.id ? "ring-2 ring-primary border-primary" : ""} ${variantOutOfStock ? "opacity-50" : ""}`}
                        onClick={() => setSelectedVariant(selectedVariant?.id === variant.id ? null : variant)}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium">{variant.name}</p>
                            <p className="text-sm text-muted-foreground">{Object.entries(variant.attributes).map(([k, v]) => `${k}: ${v}`).join(", ")}</p>
                            <p className="text-sm text-muted-foreground mt-1">SKU: {variant.sku}</p>
                          </div>
                          <div className="text-right">
                            {showPrice && <p className="text-lg font-bold">{formatCurrency(variant.base_price)}</p>}
                            {variantOutOfStock && <Badge variant="destructive">Agotado</Badge>}
                            {variantLowStock && !variantOutOfStock && <Badge variant="warning">Stock Bajo</Badge>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tabs */}
            <div className="border-t pt-6">
              <Tabs defaultValue="description" className="w-full">
                <TabsList>
                  <TabsTrigger value="description">Descripción</TabsTrigger>
                  <TabsTrigger value="specs">Especificaciones</TabsTrigger>
                </TabsList>
                <TabsContent value="description" className="mt-4 prose max-w-none">
                  <p className="whitespace-pre-wrap">{product.description || "Sin descripción disponible"}</p>
                </TabsContent>
                <TabsContent value="specs" className="mt-4">
                  <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div><dt className="text-sm text-muted-foreground">SKU</dt><dd className="font-medium">{product.sku}</dd></div>
                    <div><dt className="text-sm text-muted-foreground">Categoría</dt><dd className="font-medium">{product.category?.name}</dd></div>
                    <div><dt className="text-sm text-muted-foreground">MOQ</dt><dd className="font-medium">{product.moq} {product.moq_unit}</dd></div>
                    <div><dt className="text-sm text-muted-foreground">Empaque</dt><dd className="font-medium">{product.packaging_qty} por {product.moq_unit}</dd></div>
                    <div><dt className="text-sm text-muted-foreground">Rastreo Inventario</dt><dd className="font-medium">{product.track_inventory ? "Sí" : "No"}</dd></div>
                    {product.track_inventory && <div><dt className="text-sm text-muted-foreground">Stock Actual</dt><dd className="font-medium">{formatNumber(product.stock_quantity)}</dd></div>}
                  </dl>
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: string | number; icon: React.ElementType; color: string }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className={`h-4 w-4 text-${color}`} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}