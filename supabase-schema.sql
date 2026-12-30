-- ============================================
-- B2B WHOLESALE ECOMMERCE - SUPABASE SCHEMA
-- ============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- ENUMS
-- ============================================
CREATE TYPE user_role AS ENUM ('admin', 'manager', 'sales_rep', 'buyer', 'viewer');
CREATE TYPE company_status AS ENUM ('pending', 'active', 'suspended', 'rejected');
CREATE TYPE order_status AS ENUM ('draft', 'pending_approval', 'approved', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded');
CREATE TYPE payment_status AS ENUM ('pending', 'paid', 'partial', 'refunded', 'failed');
CREATE TYPE rfq_status AS ENUM ('open', 'quoted', 'accepted', 'rejected', 'expired');
CREATE TYPE price_list_type AS ENUM ('standard', 'volume', 'custom', 'promotional');

-- ============================================
-- COMPANIES (B2B Clients)
-- ============================================
CREATE TABLE companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    trade_name VARCHAR(255), -- Nombre comercial
    tax_id VARCHAR(50) UNIQUE NOT NULL, -- RFC/NIF/CUIT
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    website VARCHAR(255),
    status company_status DEFAULT 'pending',
    
    -- Address
    billing_address JSONB NOT NULL DEFAULT '{}',
    shipping_addresses JSONB DEFAULT '[]',
    
    -- Commercial terms
    payment_terms_days INT DEFAULT 30,
    credit_limit DECIMAL(12,2) DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'USD',
    tax_exempt BOOLEAN DEFAULT FALSE,
    tax_exempt_certificate VARCHAR(255),
    
    -- Metadata
    notes TEXT,
    tags TEXT[],
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_by UUID REFERENCES auth.users(id)
);

CREATE INDEX idx_companies_tax_id ON companies(tax_id);
CREATE INDEX idx_companies_status ON companies(status);
CREATE INDEX idx_companies_email ON companies(email);

-- ============================================
-- COMPANY USERS (Multi-user per company)
-- ============================================
CREATE TABLE company_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role user_role DEFAULT 'buyer',
    permissions JSONB DEFAULT '{}', -- Custom permissions
    is_primary BOOLEAN DEFAULT FALSE, -- Main contact
    active BOOLEAN DEFAULT TRUE,
    invited_at TIMESTAMPTZ DEFAULT NOW(),
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(company_id, user_id)
);

CREATE INDEX idx_company_users_company ON company_users(company_id);
CREATE INDEX idx_company_users_user ON company_users(user_id);

-- ============================================
-- CATEGORIES
-- ============================================
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    image_url VARCHAR(500),
    parent_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_categories_parent ON categories(parent_id);
CREATE INDEX idx_categories_slug ON categories(slug);

-- ============================================
-- PRODUCTS
-- ============================================
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    short_description VARCHAR(500),
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    
    -- Pricing (base prices)
    base_price DECIMAL(12,2) NOT NULL DEFAULT 0, -- Lista precio público
    cost_price DECIMAL(12,2) DEFAULT 0, -- Para márgenes
    compare_at_price DECIMAL(12,2), -- Precio tachado
    
    -- Inventory
    track_inventory BOOLEAN DEFAULT TRUE,
    stock_quantity INT DEFAULT 0,
    low_stock_threshold INT DEFAULT 10,
    allow_backorder BOOLEAN DEFAULT FALSE,
    
    -- B2B Specific
    moq INT DEFAULT 1, -- Minimum Order Quantity
    moq_unit VARCHAR(20) DEFAULT 'units', -- units, boxes, pallets, kg, m
    packaging_qty INT DEFAULT 1, -- Unidades por caja/paquete
    weight DECIMAL(10,3), -- kg
    dimensions JSONB, -- {length, width, height} en cm
    
    -- Variants (simple - for complex use separate table)
    has_variants BOOLEAN DEFAULT FALSE,
    variant_options JSONB DEFAULT '[]', -- [{name: "Color", values: ["Red", "Blue"]}]
    
    -- Media
    images JSONB DEFAULT '[]', -- [{url, alt, sort_order}]
    videos JSONB DEFAULT '[]',
    documents JSONB DEFAULT '[]', -- PDFs, datasheets
    
    -- SEO
    meta_title VARCHAR(255),
    meta_description TEXT,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    is_featured BOOLEAN DEFAULT FALSE,
    visibility VARCHAR(20) DEFAULT 'public', -- public, private, hidden
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_by UUID REFERENCES auth.users(id)
);

CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_products_slug ON products(slug);
CREATE INDEX idx_products_active ON products(is_active);

-- ============================================
-- PRODUCT VARIANTS (for complex variants)
-- ============================================
CREATE TABLE product_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    attributes JSONB NOT NULL DEFAULT '{}', -- {"Color": "Red", "Size": "L"}
    base_price DECIMAL(12,2) NOT NULL DEFAULT 0,
    compare_at_price DECIMAL(12,2),
    cost_price DECIMAL(12,2) DEFAULT 0,
    stock_quantity INT DEFAULT 0,
    low_stock_threshold INT DEFAULT 5,
    allow_backorder BOOLEAN DEFAULT FALSE,
    weight DECIMAL(10,3),
    images JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_product_variants_product ON product_variants(product_id);
CREATE INDEX idx_product_variants_sku ON product_variants(sku);

-- ============================================
-- PRICE LISTS (B2B Core Feature)
-- ============================================
CREATE TABLE price_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    type price_list_type DEFAULT 'standard',
    currency VARCHAR(3) DEFAULT 'USD',
    is_default BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    valid_from TIMESTAMPTZ,
    valid_until TIMESTAMPTZ,
    priority INT DEFAULT 0, -- Higher = more priority
    conditions JSONB DEFAULT '{}', -- {min_order_value, customer_tags, etc}
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_by UUID REFERENCES auth.users(id)
);

CREATE INDEX idx_price_lists_active ON price_lists(is_active);
CREATE INDEX idx_price_lists_type ON price_lists(type);

-- ============================================
-- PRICE LIST ITEMS (Product prices per list)
-- ============================================
CREATE TABLE price_list_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    price_list_id UUID NOT NULL REFERENCES price_lists(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES product_variants(id) ON DELETE CASCADE,
    price DECIMAL(12,2) NOT NULL,
    min_qty INT DEFAULT 1, -- Volume pricing: min qty for this price
    max_qty INT, -- Volume pricing: max qty (null = unlimited)
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(price_list_id, product_id, variant_id, min_qty)
);

CREATE INDEX idx_price_list_items_list ON price_list_items(price_list_id);
CREATE INDEX idx_price_list_items_product ON price_list_items(product_id);

-- ============================================
-- COMPANY PRICE LIST ASSIGNMENTS
-- ============================================
CREATE TABLE company_price_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    price_list_id UUID NOT NULL REFERENCES price_lists(id) ON DELETE CASCADE,
    is_primary BOOLEAN DEFAULT FALSE,
    valid_from TIMESTAMPTZ,
    valid_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(company_id, price_list_id)
);

CREATE INDEX idx_company_price_lists_company ON company_price_lists(company_id);

-- ============================================
-- CUSTOM PRICES (Per company-product overrides)
-- ============================================
CREATE TABLE custom_prices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES product_variants(id) ON DELETE CASCADE,
    price DECIMAL(12,2) NOT NULL,
    min_qty INT DEFAULT 1,
    max_qty INT,
    valid_from TIMESTAMPTZ,
    valid_until TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_by UUID REFERENCES auth.users(id),
    UNIQUE(company_id, product_id, variant_id, min_qty)
);

CREATE INDEX idx_custom_prices_company ON custom_prices(company_id);
CREATE INDEX idx_custom_prices_product ON custom_prices(product_id);

-- ============================================
-- ORDERS
-- ============================================
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(50) UNIQUE NOT NULL,
    company_id UUID NOT NULL REFERENCES companies(id),
    user_id UUID NOT NULL REFERENCES auth.users(id), -- Who placed the order
    
    status order_status DEFAULT 'draft',
    payment_status payment_status DEFAULT 'pending',
    
    -- Pricing snapshot
    currency VARCHAR(3) DEFAULT 'USD',
    exchange_rate DECIMAL(10,6) DEFAULT 1,
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount_amount DECIMAL(12,2) DEFAULT 0,
    discount_reason VARCHAR(255),
    tax_amount DECIMAL(12,2) DEFAULT 0,
    shipping_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    
    -- Addresses (snapshot at order time)
    billing_address JSONB NOT NULL,
    shipping_address JSONB NOT NULL,
    
    -- Notes
    customer_notes TEXT,
    internal_notes TEXT,
    terms_conditions TEXT,
    
    -- Dates
    ordered_at TIMESTAMPTZ DEFAULT NOW(),
    approved_at TIMESTAMPTZ,
    approved_by UUID REFERENCES auth.users(id),
    shipped_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancelled_reason TEXT,
    
    -- Payment
    payment_method VARCHAR(50), -- paypal, bank_transfer, credit_account
    payment_reference VARCHAR(255),
    paid_at TIMESTAMPTZ,
    
    -- Shipping
    tracking_number VARCHAR(255),
    carrier VARCHAR(100),
    shipping_method VARCHAR(100),
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_orders_company ON orders(company_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_ordered_at ON orders(ordered_at);
CREATE INDEX idx_orders_number ON orders(order_number);

-- ============================================
-- ORDER ITEMS
-- ============================================
CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    variant_id UUID REFERENCES product_variants(id),
    sku VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    attributes JSONB DEFAULT '{}',
    
    quantity INT NOT NULL DEFAULT 1,
    unit_price DECIMAL(12,2) NOT NULL,
    discount_percent DECIMAL(5,2) DEFAULT 0,
    discount_amount DECIMAL(12,2) DEFAULT 0,
    tax_rate DECIMAL(5,2) DEFAULT 0,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    line_total DECIMAL(12,2) NOT NULL,
    
    -- Fulfillment
    fulfilled_quantity INT DEFAULT 0,
    shipped_quantity INT DEFAULT 0,
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_product ON order_items(product_id);

-- ============================================
-- RFQ (Request for Quote) - B2B Feature
-- ============================================
CREATE TABLE rfqs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rfq_number VARCHAR(50) UNIQUE NOT NULL,
    company_id UUID NOT NULL REFERENCES companies(id),
    user_id UUID NOT NULL REFERENCES auth.users(id),
    assigned_to UUID REFERENCES auth.users(id), -- Sales rep
    
    status rfq_status DEFAULT 'open',
    priority VARCHAR(20) DEFAULT 'normal', -- low, normal, high, urgent
    
    currency VARCHAR(3) DEFAULT 'USD',
    valid_until TIMESTAMPTZ,
    
    shipping_address JSONB,
    notes TEXT,
    internal_notes TEXT,
    
    responded_at TIMESTAMPTZ,
    responded_by UUID REFERENCES auth.users(id),
    expires_at TIMESTAMPTZ,
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_rfqs_company ON rfqs(company_id);
CREATE INDEX idx_rfqs_status ON rfqs(status);
CREATE INDEX idx_rfqs_assigned ON rfqs(assigned_to);

-- ============================================
-- RFQ ITEMS
-- ============================================
CREATE TABLE rfq_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rfq_id UUID NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    variant_id UUID REFERENCES product_variants(id),
    quantity INT NOT NULL DEFAULT 1,
    attributes JSONB DEFAULT '{}',
    target_price DECIMAL(12,2), -- Customer's target price
    notes TEXT,
    
    -- Quote response
    quoted_price DECIMAL(12,2),
    quoted_min_qty INT,
    quoted_lead_time_days INT,
    quote_notes TEXT,
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_rfq_items_rfq ON rfq_items(rfq_id);

-- ============================================
-- QUOTES (Response to RFQ)
-- ============================================
CREATE TABLE quotes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quote_number VARCHAR(50) UNIQUE NOT NULL,
    rfq_id UUID NOT NULL REFERENCES rfqs(id),
    company_id UUID NOT NULL REFERENCES companies(id),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    
    currency VARCHAR(3) DEFAULT 'USD',
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount_amount DECIMAL(12,2) DEFAULT 0,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    shipping_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    
    valid_until TIMESTAMPTZ NOT NULL,
    terms_conditions TEXT,
    notes TEXT,
    
    status VARCHAR(20) DEFAULT 'sent', -- sent, viewed, accepted, rejected, expired
    viewed_at TIMESTAMPTZ,
    accepted_at TIMESTAMPTZ,
    rejected_at TIMESTAMPTZ,
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_quotes_rfq ON quotes(rfq_id);
CREATE INDEX idx_quotes_company ON quotes(company_id);

-- ============================================
-- QUOTE ITEMS
-- ============================================
CREATE TABLE quote_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quote_id UUID NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
    rfq_item_id UUID REFERENCES rfq_items(id),
    product_id UUID NOT NULL REFERENCES products(id),
    variant_id UUID REFERENCES product_variants(id),
    quantity INT NOT NULL DEFAULT 1,
    unit_price DECIMAL(12,2) NOT NULL,
    discount_percent DECIMAL(5,2) DEFAULT 0,
    tax_rate DECIMAL(5,2) DEFAULT 0,
    line_total DECIMAL(12,2) NOT NULL,
    lead_time_days INT,
    notes TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PAYMENTS (PayPal + other methods)
-- ============================================
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    payment_method VARCHAR(50) NOT NULL, -- paypal, bank_transfer, credit_account
    provider VARCHAR(50), -- paypal, stripe, manual
    provider_payment_id VARCHAR(255), -- PayPal order ID, transaction ID
    provider_data JSONB DEFAULT '{}', -- Full provider response
    
    amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    fee_amount DECIMAL(12,2) DEFAULT 0,
    net_amount DECIMAL(12,2) NOT NULL,
    
    status payment_status DEFAULT 'pending',
    processed_at TIMESTAMPTZ,
    failed_reason TEXT,
    refunded_at TIMESTAMPTZ,
    refunded_amount DECIMAL(12,2) DEFAULT 0,
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payments_order ON payments(order_id);
CREATE INDEX idx_payments_provider_id ON payments(provider_payment_id);
CREATE INDEX idx_payments_status ON payments(status);

-- ============================================
-- WEBHOOK EVENTS (For ERP integration)
-- ============================================
CREATE TABLE webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type VARCHAR(100) NOT NULL, -- order.created, order.paid, order.shipped, etc
    payload JSONB NOT NULL,
    source VARCHAR(50) DEFAULT 'internal', -- internal, paypal, supabase
    source_event_id VARCHAR(255),
    
    status VARCHAR(20) DEFAULT 'pending', -- pending, delivered, failed, retrying
    delivery_attempts INT DEFAULT 0,
    last_attempt_at TIMESTAMPTZ,
    last_error TEXT,
    delivered_at TIMESTAMPTZ,
    
    target_url VARCHAR(500),
    response_status INT,
    response_body TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_webhook_events_status ON webhook_events(status);
CREATE INDEX idx_webhook_events_type ON webhook_events(event_type);
CREATE INDEX idx_webhook_events_created ON webhook_events(created_at);

-- ============================================
-- WEBHOOK SUBSCRIPTIONS (ERP endpoints)
-- ============================================
CREATE TABLE webhook_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    url VARCHAR(500) NOT NULL,
    secret VARCHAR(255) NOT NULL,
    events TEXT[] NOT NULL, -- ['order.created', 'order.paid', ...]
    is_active BOOLEAN DEFAULT TRUE,
    description TEXT,
    headers JSONB DEFAULT '{}',
    retry_policy JSONB DEFAULT '{"max_attempts": 5, "backoff_multiplier": 2}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- SETTINGS
-- ============================================
CREATE TABLE settings (
    id VARCHAR(50) PRIMARY KEY DEFAULT 'global',
    general JSONB DEFAULT '{}', -- site_name, description, default_currency, timezone, etc.
    b2b JSONB DEFAULT '{}', -- require_approval, allow_guest_orders, default_payment_terms, min_order_amount, require_moq
    notifications JSONB DEFAULT '{}', -- order_email, rfq_email, quote_email, low_stock_email, weekly_report
    integrations JSONB DEFAULT '{}', -- paypal_enabled, paypal_client_id, erp_webhook_url, etc.
    updated_by UUID REFERENCES auth.users(id),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- ACTIVITY LOG / AUDIT
-- ============================================
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL, -- order, product, company, etc
    entity_id UUID NOT NULL,
    action VARCHAR(50) NOT NULL, -- created, updated, deleted, status_changed
    user_id UUID REFERENCES auth.users(id),
    company_id UUID REFERENCES companies(id),
    changes JSONB, -- {field: {old, new}}
    metadata JSONB DEFAULT '{}',
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_activity_logs_entity ON activity_logs(entity_type, entity_id);
CREATE INDEX idx_activity_logs_user ON activity_logs(user_id);
CREATE INDEX idx_activity_logs_company ON activity_logs(company_id);
CREATE INDEX idx_activity_logs_created ON activity_logs(created_at);

-- ============================================
-- NOTIFICATIONS
-- ============================================
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL, -- order_placed, order_shipped, rfq_received, quote_ready, etc
    title VARCHAR(255) NOT NULL,
    message TEXT,
    data JSONB DEFAULT '{}',
    read_at TIMESTAMPTZ,
    action_url VARCHAR(500),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(read_at);

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_price_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE rfqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE rfq_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS HELPER FUNCTIONS (SECURITY DEFINER to avoid infinite recursion)
-- ============================================
CREATE OR REPLACE FUNCTION is_platform_admin()
RETURNS BOOLEAN AS $$
    SELECT COALESCE(
        (auth.jwt() -> 'app_metadata' ->> 'platform_role') IN ('superadmin', 'admin'),
        false
    );
$$ LANGUAGE sql STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION is_admin_or_manager()
RETURNS BOOLEAN AS $$
    SELECT public.is_platform_admin();
$$ LANGUAGE sql STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION user_company_ids()
RETURNS SETOF UUID AS $$
    SELECT company_id FROM public.company_users
    WHERE user_id = (SELECT auth.uid()) AND active = true;
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION user_can_order_company_ids()
RETURNS SETOF UUID AS $$
    SELECT company_id FROM public.company_users
    WHERE user_id = (SELECT auth.uid())
      AND active = true
      AND role IN ('buyer', 'admin', 'manager');
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION is_company_admin(p_company_id UUID)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.company_users
        WHERE user_id = (SELECT auth.uid())
          AND company_id = p_company_id
          AND role IN ('admin', 'manager')
          AND active = true
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- ============================================
-- RLS POLICIES - COMPANIES
-- ============================================
-- Admins see and manage all companies
CREATE POLICY "Admins full access companies" ON companies
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

-- Company users see their company
CREATE POLICY "Company users view own company" ON companies
    FOR SELECT TO authenticated
    USING (id IN (SELECT user_company_ids()));

-- ============================================
-- RLS POLICIES - COMPANY_USERS
-- ============================================
CREATE POLICY "Admins manage company_users" ON company_users
    FOR ALL TO authenticated
    USING (is_company_admin(company_id))
    WITH CHECK (is_company_admin(company_id));

CREATE POLICY "Users view own company_users" ON company_users
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid() OR
        company_id IN (SELECT user_company_ids())
    );

-- ============================================
-- RLS POLICIES - PRODUCTS & CATEGORIES
-- ============================================
CREATE POLICY "Active categories visible" ON categories
    FOR SELECT TO anon, authenticated
    USING (is_active = true);

CREATE POLICY "Admins manage categories" ON categories
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

CREATE POLICY "Public products visible" ON products
    FOR SELECT TO anon, authenticated
    USING (is_active = true AND visibility = 'public');

CREATE POLICY "Active variants of public products visible to anon" ON product_variants
    FOR SELECT TO anon
    USING (
        is_active = true
        AND EXISTS (
            SELECT 1 FROM products
            WHERE products.id = product_variants.product_id
            AND products.is_active = true
            AND products.visibility = 'public'
        )
    );

CREATE POLICY "Active variants of catalog products visible to authenticated" ON product_variants
    FOR SELECT TO authenticated
    USING (
        is_active = true
        AND EXISTS (
            SELECT 1 FROM products
            WHERE products.id = product_variants.product_id
            AND products.is_active = true
            AND products.visibility IN ('public', 'private')
        )
    );

CREATE POLICY "Admins manage product variants" ON product_variants
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

CREATE POLICY "Authenticated see private products" ON products
    FOR SELECT TO authenticated
    USING (is_active = true AND visibility IN ('public', 'private'));

CREATE POLICY "Admins manage products" ON products
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

-- ============================================
-- RLS POLICIES - ORDERS, ITEMS & PAYMENTS
-- ============================================
CREATE POLICY "Company users view own orders" ON orders
    FOR SELECT TO authenticated
    USING (company_id IN (SELECT user_company_ids()));

CREATE POLICY "Buyers create orders" ON orders
    FOR INSERT TO authenticated
    WITH CHECK (
        company_id IN (SELECT user_can_order_company_ids())
        AND user_id = auth.uid()
    );

CREATE POLICY "Admins manage all orders" ON orders
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

CREATE POLICY "Company users view own order items" ON order_items
    FOR SELECT TO authenticated
    USING (
        order_id IN (
            SELECT id FROM orders WHERE company_id IN (SELECT user_company_ids())
        )
    );

CREATE POLICY "Admins manage order items" ON order_items
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

CREATE POLICY "Company users view own payments" ON payments
    FOR SELECT TO authenticated
    USING (
        order_id IN (
            SELECT id FROM orders WHERE company_id IN (SELECT user_company_ids())
        )
    );

CREATE POLICY "Admins manage payments" ON payments
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

-- ============================================
-- RLS POLICIES - RFQS & ITEMS
-- ============================================
CREATE POLICY "Company users view own rfqs" ON rfqs
    FOR SELECT TO authenticated
    USING (company_id IN (SELECT user_company_ids()));

CREATE POLICY "Buyers create rfqs" ON rfqs
    FOR INSERT TO authenticated
    WITH CHECK (
        company_id IN (SELECT user_can_order_company_ids())
        AND user_id = auth.uid()
    );

CREATE POLICY "Sales reps view assigned rfqs" ON rfqs
    FOR SELECT TO authenticated
    USING (
        assigned_to = auth.uid() OR
        is_admin_or_manager()
    );

CREATE POLICY "Company users view own rfq items" ON rfq_items
    FOR SELECT TO authenticated
    USING (
        rfq_id IN (
            SELECT id FROM rfqs WHERE company_id IN (SELECT user_company_ids())
        )
    );

CREATE POLICY "Admins manage rfq items" ON rfq_items
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

-- ============================================
-- RLS POLICIES - QUOTES & ITEMS
-- ============================================
CREATE POLICY "Company users view own quotes" ON quotes
    FOR SELECT TO authenticated
    USING (company_id IN (SELECT user_company_ids()));

CREATE POLICY "Admins manage quotes" ON quotes
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

CREATE POLICY "Company users view own quote items" ON quote_items
    FOR SELECT TO authenticated
    USING (
        quote_id IN (
            SELECT id FROM quotes WHERE company_id IN (SELECT user_company_ids())
        )
    );

CREATE POLICY "Admins manage quote items" ON quote_items
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

-- ============================================
-- RLS POLICIES - PRICE LISTS
-- ============================================
CREATE POLICY "Admins manage price lists" ON price_lists
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

CREATE POLICY "Company users view assigned price lists" ON price_lists
    FOR SELECT TO authenticated
    USING (
        id IN (
            SELECT price_list_id FROM company_price_lists cpl
            WHERE cpl.company_id IN (SELECT user_company_ids())
        )
    );

-- ============================================
-- RLS POLICIES - CUSTOM PRICES
-- ============================================
CREATE POLICY "Admins manage custom prices" ON custom_prices
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

CREATE POLICY "Company users view own custom prices" ON custom_prices
    FOR SELECT TO authenticated
    USING (company_id IN (SELECT user_company_ids()));

-- ============================================
-- RLS POLICIES - NOTIFICATIONS
-- ============================================
CREATE POLICY "Users view own notifications" ON notifications
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

-- ============================================
-- RLS POLICIES - SETTINGS
-- ============================================
CREATE POLICY "Admins manage settings" ON settings
    FOR ALL TO authenticated
    USING (is_admin_or_manager())
    WITH CHECK (is_admin_or_manager());

-- ============================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_companies_updated_at BEFORE UPDATE ON companies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_company_users_updated_at BEFORE UPDATE ON company_users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_product_variants_updated_at BEFORE UPDATE ON product_variants FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_price_lists_updated_at BEFORE UPDATE ON price_lists FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_price_list_items_updated_at BEFORE UPDATE ON price_list_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_company_price_lists_updated_at BEFORE UPDATE ON company_price_lists FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_custom_prices_updated_at BEFORE UPDATE ON custom_prices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_settings_updated_at BEFORE UPDATE ON settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_order_items_updated_at BEFORE UPDATE ON order_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_rfqs_updated_at BEFORE UPDATE ON rfqs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_rfq_items_updated_at BEFORE UPDATE ON rfq_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_quotes_updated_at BEFORE UPDATE ON quotes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_webhook_events_updated_at BEFORE UPDATE ON webhook_events FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_webhook_subscriptions_updated_at BEFORE UPDATE ON webhook_subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- HELPER FUNCTIONS
-- ============================================

-- Get effective price for a company/product/qty
CREATE OR REPLACE FUNCTION get_effective_price(
    p_company_id UUID,
    p_product_id UUID,
    p_variant_id UUID DEFAULT NULL,
    p_quantity INT DEFAULT 1
) RETURNS DECIMAL(12,2) AS $$
DECLARE
    v_price DECIMAL(12,2);
BEGIN
    -- 1. Check custom price (highest priority)
    SELECT price INTO v_price
    FROM custom_prices
    WHERE company_id = p_company_id
      AND product_id = p_product_id
      AND (variant_id IS NULL OR variant_id = p_variant_id)
      AND min_qty <= p_quantity
      AND (max_qty IS NULL OR max_qty >= p_quantity)
      AND (valid_from IS NULL OR valid_from <= NOW())
      AND (valid_until IS NULL OR valid_until >= NOW())
    ORDER BY min_qty DESC, valid_from DESC
    LIMIT 1;
    
    IF v_price IS NOT NULL THEN
        RETURN v_price;
    END IF;
    
    -- 2. Check company price lists
    SELECT pli.price INTO v_price
    FROM price_list_items pli
    JOIN company_price_lists cpl ON cpl.price_list_id = pli.price_list_id
    JOIN price_lists pl ON pl.id = cpl.price_list_id
    WHERE cpl.company_id = p_company_id
      AND pli.product_id = p_product_id
      AND (pli.variant_id IS NULL OR pli.variant_id = p_variant_id)
      AND pli.min_qty <= p_quantity
      AND (pli.max_qty IS NULL OR pli.max_qty >= p_quantity)
      AND cpl.is_primary = true
      AND pl.is_active = true
      AND (cpl.valid_from IS NULL OR cpl.valid_from <= NOW())
      AND (cpl.valid_until IS NULL OR cpl.valid_until >= NOW())
    ORDER BY pli.min_qty DESC, pl.priority DESC
    LIMIT 1;
    
    IF v_price IS NOT NULL THEN
        RETURN v_price;
    END IF;
    
    -- 3. Fallback to product base price
    SELECT base_price INTO v_price
    FROM public.products
    WHERE id = p_product_id;
    
    RETURN COALESCE(v_price, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Generate order number
CREATE OR REPLACE FUNCTION generate_order_number() RETURNS VARCHAR(50) AS $$
DECLARE
    v_number VARCHAR(50);
    v_year INT := EXTRACT(YEAR FROM NOW());
    v_seq INT;
BEGIN
    SELECT COALESCE(MAX(CAST(SUBSTRING(order_number FROM '\d+$') AS INT)), 0) + 1
    INTO v_seq
    FROM public.orders
    WHERE order_number LIKE 'ORD-' || v_year || '-%';
    
    v_number := 'ORD-' || v_year || '-' || LPAD(v_seq::TEXT, 6, '0');
    RETURN v_number;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Generate RFQ number
CREATE OR REPLACE FUNCTION generate_rfq_number() RETURNS VARCHAR(50) AS $$
DECLARE
    v_number VARCHAR(50);
    v_year INT := EXTRACT(YEAR FROM NOW());
    v_seq INT;
BEGIN
    SELECT COALESCE(MAX(CAST(SUBSTRING(rfq_number FROM '\d+$') AS INT)), 0) + 1
    INTO v_seq
    FROM public.rfqs
    WHERE rfq_number LIKE 'RFQ-' || v_year || '-%';
    
    v_number := 'RFQ-' || v_year || '-' || LPAD(v_seq::TEXT, 6, '0');
    RETURN v_number;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger to set order_number on insert
CREATE OR REPLACE FUNCTION set_order_number() RETURNS TRIGGER AS $$
BEGIN
    IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
        NEW.order_number := public.generate_order_number();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trigger_set_order_number
    BEFORE INSERT ON orders
    FOR EACH ROW EXECUTE FUNCTION set_order_number();

-- Trigger to set rfq_number on insert
CREATE OR REPLACE FUNCTION set_rfq_number() RETURNS TRIGGER AS $$
BEGIN
    IF NEW.rfq_number IS NULL OR NEW.rfq_number = '' THEN
        NEW.rfq_number := public.generate_rfq_number();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trigger_set_rfq_number
    BEFORE INSERT ON rfqs
    FOR EACH ROW EXECUTE FUNCTION set_rfq_number();

-- ============================================
-- INITIAL DATA
-- ============================================

-- Default price list
INSERT INTO price_lists (name, description, type, currency, is_default, is_active, priority)
VALUES ('Lista Pública', 'Precios base para clientes sin lista asignada', 'standard', 'USD', true, true, 0);

-- Default global settings
INSERT INTO settings (id, general, b2b, notifications, integrations)
VALUES (
    'global',
    '{"siteName": "B2B Wholesale", "siteDescription": "Plataforma mayorista B2B", "defaultCurrency": "USD", "defaultLanguage": "es", "timezone": "America/Mexico_City"}',
    '{"requireApproval": true, "allowGuestOrders": false, "defaultPaymentTerms": 30, "minOrderAmount": 100, "requireMOQ": true}',
    '{"orderEmail": true, "rfqEmail": true, "quoteEmail": true, "lowStockEmail": true, "weeklyReport": false}',
    '{"paypalEnabled": true, "paypalClientId": "", "paypalWebhookId": "", "erpWebhookUrl": "", "erpWebhookSecret": ""}'
);

-- Default categories
INSERT INTO categories (name, slug, description, sort_order) VALUES
('Herramientas', 'herramientas', 'Herramientas manuales y eléctricas', 1),
('Ferretería', 'ferreteria', 'Artículos de ferretería general', 2),
('Construcción', 'construccion', 'Materiales de construcción', 3),
('Seguridad Industrial', 'seguridad-industrial', 'Equipos de protección personal', 4),
('Plomería', 'plomeria', 'Artículos de plomería', 5),
('Electricidad', 'electricidad', 'Material eléctrico', 6);

-- ============================================
-- VIEWS FOR ADMIN DASHBOARD
-- ============================================

-- Order summary view
CREATE OR REPLACE VIEW v_order_summary WITH (security_invoker = true) AS
SELECT
    o.id,
    o.order_number,
    o.company_id,
    c.name AS company_name,
    c.trade_name AS company_trade_name,
    o.user_id,
    u.email AS user_email,
    o.status,
    o.payment_status,
    o.currency,
    o.subtotal,
    o.discount_amount,
    o.tax_amount,
    o.shipping_amount,
    o.total_amount,
    o.ordered_at,
    o.approved_at,
    o.shipped_at,
    o.delivered_at,
    o.payment_method,
    o.tracking_number,
    COUNT(oi.id) AS items_count,
    SUM(oi.quantity) AS total_quantity
FROM orders o
JOIN companies c ON c.id = o.company_id
JOIN auth.users u ON u.id = o.user_id
LEFT JOIN order_items oi ON oi.order_id = o.id
GROUP BY o.id, c.name, c.trade_name, u.email;

-- RFQ summary view
CREATE OR REPLACE VIEW v_rfq_summary WITH (security_invoker = true) AS
SELECT
    r.id,
    r.rfq_number,
    r.company_id,
    c.name AS company_name,
    c.trade_name AS company_trade_name,
    r.user_id,
    u.email AS user_email,
    r.assigned_to,
    au.email AS assigned_email,
    r.status,
    r.priority,
    r.currency,
    r.valid_until,
    r.responded_at,
    r.expires_at,
    COUNT(ri.id) AS items_count,
    SUM(ri.quantity) AS total_quantity
FROM rfqs r
JOIN companies c ON c.id = r.company_id
JOIN auth.users u ON u.id = r.user_id
LEFT JOIN auth.users au ON au.id = r.assigned_to
LEFT JOIN rfq_items ri ON ri.rfq_id = r.id
GROUP BY r.id, c.name, c.trade_name, u.email, au.email;

-- Product with stock view
CREATE OR REPLACE VIEW v_product_stock WITH (security_invoker = true) AS
SELECT
    p.id,
    p.sku,
    p.name,
    p.category_id,
    cat.name AS category_name,
    p.base_price,
    p.cost_price,
    p.stock_quantity,
    p.low_stock_threshold,
    p.track_inventory,
    p.moq,
    p.moq_unit,
    p.is_active,
    CASE
        WHEN p.track_inventory = false THEN 'untracked'
        WHEN p.stock_quantity <= 0 THEN 'out_of_stock'
        WHEN p.stock_quantity <= p.low_stock_threshold THEN 'low_stock'
        ELSE 'in_stock'
    END AS stock_status
FROM products p
LEFT JOIN categories cat ON cat.id = p.category_id;

REVOKE ALL ON v_order_summary FROM anon, authenticated;
REVOKE ALL ON v_rfq_summary FROM anon, authenticated;