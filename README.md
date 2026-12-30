# B2B Wholesale Ecommerce Platform

Una plataforma completa de comercio electrónico B2B mayorista construida con Next.js 15, TypeScript, Supabase y PayPal.

## 🚀 Características Principales

### 🏢 Gestión Multi-Empresa (B2B)
- **Cuentas empresariales** con múltiples usuarios y roles (admin, manager, sales_rep, buyer, viewer)
- **Catálogos privados** con visibilidad controlada por empresa
- **Listas de precios personalizadas** por cliente/empresa
- **Precios por escalas de volumen** (1-10, 11-50, 51+ unidades)
- **Pedidos mínimos (MOQ)** por producto y empaque
- **Cuentas corrientes** con límite de crédito y plazos de pago

### 📋 Flujo de Cotizaciones (RFQ)
- **Solicitud de Presupuesto (RFQ)** completa con prioridades
- **Asignación a vendedores** para gestión comercial
- **Cotizaciones** con validez, términos y conversión a pedido
- **Negociación de precios** por item

### 🛒 Pedidos y Pagos
- **Carrito de compras** B2B con precios dinámicos por empresa
- **Carrito persistente** guardado en el navegador entre sesiones
- **Estados de pedido**: borrador → aprobación → procesando → enviado → entregado
- **Integración PayPal** completa (Orders API, Captures, Webhooks, Refunds)
- **Webhooks de PayPal verificados** mediante validación de firma
- **Métodos de pago**: PayPal, Transferencia bancaria, Cuenta corriente
- **Reordenar pedidos** con verificación de disponibilidad y stock
- **Facturas PDF** descargables desde el historial de pedidos
- **Notificaciones por email** para pedidos, RFQs y cotizaciones (Resend)
- **Facturación automática** y webhooks para ERP

### 📊 Panel de Administración
- **Dashboard** con métricas en tiempo real
- **Gestión de empresas** (CRUD, usuarios, estados)
- **Catálogo de productos** (variantes, imágenes, stock, precios)
- **Gestión de pedidos** (aprobar, procesar, enviar, facturar)
- **RFQs y Cotizaciones** (asignar, responder, convertir)
- **Listas de precios** (estándar, volumen, promocionales, personalizadas)
- **Precios personalizados** negociados por empresa-producto
- **Configuración** (general, B2B, notificaciones, integraciones)

### 🔧 Tecnologías
- **Frontend**: Next.js 15 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS v4, Radix UI, Lucide React
- **Backend**: Supabase (PostgreSQL, Auth, Realtime, Storage)
- **Pagos**: PayPal Server SDK + PayPal JS SDK
- **Forms**: React Hook Form + Zod
- **Charts**: Recharts
- **State**: React Context + Server Components

## 📦 Estructura del Proyecto

```
b2b-ecommerce/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── admin/              # Panel de administración
│   │   │   ├── companies/      # Gestión de empresas
│   │   │   ├── products/       # Catálogo de productos
│   │   │   ├── orders/         # Gestión de pedidos
│   │   │   ├── rfqs/           # Solicitudes de presupuesto
│   │   │   ├── quotes/         # Cotizaciones
│   │   │   ├── price-lists/    # Listas de precios
│   │   │   ├── custom-prices/  # Precios personalizados
│   │   │   ├── users/          # Usuarios
│   │   │   └── settings/       # Configuración
│   │   ├── auth/               # Autenticación (login, register, callback)
│   │   ├── api/                # API Routes
│   │   │   ├── auth/           # Login, logout
│   │   │   ├── paypal/         # PayPal (create-order, capture, webhook)
│   │   │   └── webhooks/       # ERP webhooks
│   │   ├── catalog/            # Catálogo público
│   │   ├── products/           # Detalle de producto
│   │   ├── dashboard/          # Dashboard cliente
│   │   ├── orders/             # Mis pedidos
│   │   ├── rfqs/               # Mis RFQs
│   │   ├── quotes/             # Mis cotizaciones
│   │   ├── cart/               # Carrito de compras
│   │   └── account/            # Mi cuenta
│   ├── components/
│   │   ├── ui/                 # Componentes base (shadcn/ui style)
│   │   ├── layout/             # Header, Sidebar, AdminLayout
│   │   ├── admin/              # Componentes del panel admin
│   │   ├── dashboard/          # Componentes del dashboard cliente
│   │   ├── catalog/            # Catálogo de productos
│   │   ├── products/           # Detalle de producto
│   │   ├── orders/             # Lista de pedidos
│   │   ├── rfqs/               # Lista de RFQs
│   │   ├── quotes/             # Lista de cotizaciones
│   │   ├── cart/               # Carrito de compras
│   │   └── account/            # Configuración de cuenta
│   ├── lib/
│   │   ├── api.ts              # Funciones de base de datos (Supabase)
│   │   ├── paypal.ts           # Cliente PayPal Server SDK
│   │   ├── supabase/           # Clientes Supabase (client, server)
│   │   ├── types.ts            # Tipos TypeScript
│   │   └── utils.ts            # Utilidades
│   ├── hooks/                  # Custom hooks (use-toast)
│   └── middleware.ts           # Auth middleware
├── supabase-schema.sql         # Esquema completo de base de datos
├── .env.example                # Variables de entorno
└── package.json
```

## 🗄️ Base de Datos (Supabase)

El esquema incluye todas las tablas necesarias para B2B:

- **companies** - Empresas clientes
- **company_users** - Usuarios por empresa con roles
- **categories** - Categorías de productos
- **products** - Productos con variantes, stock, MOQ
- **product_variants** - Variantes complejas
- **price_lists** - Listas de precios (estándar, volumen, promocional)
- **price_list_items** - Precios por producto/lista
- **company_price_lists** - Asignación listas a empresas
- **custom_prices** - Precios negociados empresa-producto
- **orders** - Pedidos con estados completos
- **order_items** - Items de pedido
- **rfqs** - Solicitudes de presupuesto
- **rfq_items** - Items de RFQ
- **quotes** - Cotizaciones
- **quote_items** - Items de cotización
- **payments** - Pagos (PayPal + otros)
- **webhook_events** - Eventos para ERP
- **webhook_subscriptions** - Suscripciones ERP
- **activity_logs** - Auditoría
- **notifications** - Notificaciones usuario

### Funciones SQL Incluidas
- `get_effective_price()` - Calcula precio dinámico por empresa/producto/cantidad
- `generate_order_number()` / `generate_rfq_number()` - Numeración automática
- Triggers para `updated_at` y numeración

### Row Level Security (RLS)
Políticas completas para:
- Acceso por empresa (multi-tenant)
- Roles de usuario (admin, manager, buyer, etc.)
- Visibilidad de productos (público/privado)
- Acceso a pedidos, RFQs, cotizaciones propias

## 🔐 Autenticación

- **Supabase Auth** con email/password y OAuth (Google, GitHub)
- **Registro de empresa** integrado en signup
- **Invitación de usuarios** a empresas existentes
- **Middleware** de protección de rutas
- **Row Level Security** en base de datos

## 💳 Pagos con PayPal

### Server SDK (Node.js)
- Crear orden PayPal
- Capturar pago
- Verificar webhooks
- Procesar reembolsos

### Client SDK (React)
- Botón PayPal inteligente
- Flujo de aprobación
- Manejo de errores

### Webhooks
- `PAYMENT.CAPTURE.COMPLETED` → Marcar pedido pagado
- `PAYMENT.CAPTURE.REFUNDED` → Procesar reembolso
- `CUSTOMER.DISPUTE.CREATED` → Notificar admin

## 🔄 Webhooks para ERP

Sistema event-driven para integración con ERP externos:

```typescript
// Eventos soportados
order.created
order.approved
order.paid
order.shipped
order.delivered
order.cancelled
rfq.created
quote.created
company.created
product.updated
```

- Reintentos automáticos con backoff exponencial
- Firma HMAC para seguridad
- Logs de entrega y errores

## 🚀 Instalación y Configuración

### 1. Clonar e instalar dependencias
```bash
cd b2b-ecommerce
npm install
```

### 2. Configurar variables de entorno
```bash
cp .env.example .env.local
```

Edita `.env.local` con tus credenciales:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# PayPal
PAYPAL_CLIENT_ID=your-client-id
PAYPAL_CLIENT_SECRET=your-client-secret
PAYPAL_ENVIRONMENT=sandbox
NEXT_PUBLIC_PAYPAL_CLIENT_ID=your-client-id
PAYPAL_WEBHOOK_ID=your-webhook-id

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME="B2B Wholesale"

# Webhooks
WEBHOOK_SECRET=your-webhook-secret
ERP_WEBHOOK_URL=https://your-erp.com/webhook
CRON_SECRET=your-cron-secret

# Email (opcional; habilita notificaciones)
RESEND_API_KEY=your-resend-api-key
EMAIL_FROM=orders@yourdomain.com
```

### 3. Configurar Supabase
1. Crear proyecto en [Supabase](https://supabase.com)
2. Ejecutar `supabase-schema.sql` en el SQL Editor
3. Si la base de datos ya existía, ejecutar también `supabase/migrations/20261217000000_public_catalog_read_policies.sql` para habilitar la lectura pública segura de categorías y variantes activas.
4. Configurar Auth providers (Email, Google, GitHub)
5. Configurar URLs de redirección en Auth settings

### 4. Configurar PayPal
1. Crear app en [PayPal Developer](https://developer.paypal.com)
2. Obtener Client ID y Secret
3. Configurar webhook URL: `https://your-domain.com/api/paypal/webhook`
4. Suscribirse a eventos: `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.REFUNDED`, `CUSTOMER.DISPUTE.CREATED`

### 5. Ejecutar en desarrollo
```bash
npm run dev
```

Abrir http://localhost:3000

## 📝 Scripts Disponibles

```bash
npm run dev          # Servidor de desarrollo
npm run build        # Build de producción
npm run start        # Servidor de producción
npm test -- --runInBand # Ejecutar tests
npm run lint         # ESLint
npm run type-check   # TypeScript check
```

### Suite de pruebas

La suite incluye 13 tests para la verificación de webhooks de PayPal y el carrito de compras.

## 🌐 Despliegue

### Vercel (Recomendado)
1. Conectar repositorio a Vercel
2. Configurar variables de entorno
3. Desplegar automáticamente

### Docker
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

## 📚 Guías de Uso

### Crear Primera Empresa (Admin)
1. Registrarse en `/auth/register`
2. En Supabase Dashboard, cambiar `status` de empresa a `active`
3. Asignar lista de precios por defecto

### Configurar Precios por Volumen
1. Admin → Listas de Precio → Nueva Lista
2. Tipo: "Por Volumen"
3. Agregar productos con escalas (min_qty, max_qty, price)
4. Asignar a empresa en "Empresas" → "Listas de Precio"

### Crear Precio Personalizado
1. Admin → Precios Personalizados → Nuevo Precio
2. Seleccionar empresa, producto, cantidad mínima
2. Establecer precio negociado

### Flujo RFQ → Cotización → Pedido
1. Cliente crea RFQ en `/rfqs/new`
2. Admin asigna a vendedor
3. Vendedor crea cotización en `/admin/rfqs/:id/quote`
4. Cliente ve cotización en `/quotes/:id`
5. Cliente acepta → Se crea pedido automáticamente

## 🤝 Contribuir

1. Fork del repositorio
2. Crear rama feature (`git checkout -b feature/nueva-funcionalidad`)
3. Commit cambios (`git commit -am 'Agregar nueva funcionalidad'`)
4. Push a la rama (`git push origin feature/nueva-funcionalidad`)
5. Crear Pull Request

## 📄 Licencia

MIT License - Ver archivo LICENSE para detalles.

## 🆘 Soporte

- **Documentación**: `/docs` (por implementar)
- **Issues**: GitHub Issues
- **Email**: soporte@b2b-wholesale.com

---

Desarrollado con ❤️ para el comercio B2B moderno.