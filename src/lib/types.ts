import type { User } from "@supabase/supabase-js";

// ============================================
// ENUMS (matching database)
// ============================================
export type UserRole = "admin" | "manager" | "sales_rep" | "buyer" | "viewer";
export type CompanyStatus = "pending" | "active" | "suspended" | "rejected";
export type OrderStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";
export type PaymentStatus = "pending" | "paid" | "partial" | "refunded" | "failed";
export type RFQStatus = "open" | "quoted" | "accepted" | "rejected" | "expired";
export type PriceListType = "standard" | "volume" | "custom" | "promotional";

// ============================================
// CORE TYPES
// ============================================

export interface Address {
  name?: string;
  company?: string;
  street: string;
  street2?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  phone?: string;
  email?: string;
}

export interface Company {
  id: string;
  name: string;
  trade_name?: string;
  tax_id: string;
  email: string;
  phone?: string;
  website?: string;
  status: CompanyStatus;
  billing_address: Address;
  shipping_addresses: Address[];
  payment_terms_days: number;
  credit_limit: number;
  currency: string;
  tax_exempt: boolean;
  tax_exempt_certificate?: string;
  notes?: string;
  tags: string[];
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  created_by?: string;
}

export interface CompanyUser {
  id: string;
  company_id: string;
  user_id: string;
  role: UserRole;
  permissions: Record<string, unknown>;
  is_primary: boolean;
  active: boolean;
  invited_at: string;
  accepted_at?: string;
  created_at: string;
  updated_at: string;
  // Joined fields
  user?: User;
  company?: Company;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
  parent_id?: string;
  sort_order: number;
  is_active: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  // Nested
  children?: Category[];
  parent?: Category;
}

export interface ProductImage {
  url: string;
  alt?: string;
  sort_order: number;
}

export interface ProductVariantOption {
  name: string;
  values: string[];
}

export interface ProductDimensions {
  length: number;
  width: number;
  height: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  description?: string;
  short_description?: string;
  category_id?: string;
  base_price: number;
  cost_price: number;
  compare_at_price?: number;
  track_inventory: boolean;
  stock_quantity: number;
  low_stock_threshold: number;
  allow_backorder: boolean;
  moq: number;
  moq_unit: string;
  packaging_qty: number;
  weight?: number;
  dimensions?: ProductDimensions;
  has_variants: boolean;
  variant_options: ProductVariantOption[];
  images: ProductImage[];
  videos: string[];
  documents: string[];
  meta_title?: string;
  meta_description?: string;
  is_active: boolean;
  is_featured: boolean;
  visibility: "public" | "private" | "hidden";
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  created_by?: string;
  // Joined
  category?: Category;
  variants?: ProductVariant[];
  effective_price?: number; // For company-specific pricing
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string;
  name: string;
  attributes: Record<string, string>;
  base_price: number;
  compare_at_price?: number;
  cost_price: number;
  stock_quantity: number;
  low_stock_threshold: number;
  allow_backorder: boolean;
  weight?: number;
  images: ProductImage[];
  is_active: boolean;
  sort_order: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface PriceList {
  id: string;
  name: string;
  description?: string;
  type: PriceListType;
  currency: string;
  is_default: boolean;
  is_active: boolean;
  valid_from?: string;
  valid_until?: string;
  priority: number;
  conditions: Record<string, unknown>;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  created_by?: string;
  // Joined
  items?: Array<PriceListItem & { count?: number }>;
  companies?: Array<{ count?: number }>;
}

export interface PriceListItem {
  id: string;
  price_list_id: string;
  product_id: string;
  variant_id?: string;
  price: number;
  min_qty: number;
  max_qty?: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  // Joined
  product?: Product;
  variant?: ProductVariant;
  company?: Pick<Company, "id" | "name" | "trade_name">;
}

export interface CompanyPriceList {
  id: string;
  company_id: string;
  price_list_id: string;
  is_primary: boolean;
  valid_from?: string;
  valid_until?: string;
  created_at: string;
  updated_at: string;
  // Joined
  price_list?: PriceList;
}

export interface CustomPrice {
  id: string;
  company_id: string;
  product_id: string;
  variant_id?: string;
  price: number;
  min_qty: number;
  max_qty?: number;
  valid_from?: string;
  valid_until?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  created_by?: string;
  // Joined
  product?: Product;
  variant?: ProductVariant;
  company?: Pick<Company, "id" | "name" | "trade_name">;
}

export interface Order {
  id: string;
  order_number: string;
  company_id: string;
  user_id: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  currency: string;
  exchange_rate: number;
  subtotal: number;
  discount_amount: number;
  discount_reason?: string;
  tax_amount: number;
  shipping_amount: number;
  total_amount: number;
  billing_address: Address;
  shipping_address: Address;
  customer_notes?: string;
  internal_notes?: string;
  terms_conditions?: string;
  ordered_at: string;
  approved_at?: string;
  approved_by?: string;
  shipped_at?: string;
  delivered_at?: string;
  cancelled_at?: string;
  cancelled_reason?: string;
  payment_method?: string;
  payment_reference?: string;
  paid_at?: string;
  tracking_number?: string;
  carrier?: string;
  shipping_method?: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  // Joined
  company?: Company;
  user?: User;
  items?: OrderItem[];
  payments?: Payment[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  variant_id?: string;
  sku: string;
  name: string;
  attributes: Record<string, string>;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
  fulfilled_quantity: number;
  shipped_quantity: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  // Joined
  product?: Product;
  variant?: ProductVariant;
  company?: Pick<Company, "id" | "name" | "trade_name">;
}

export interface RFQ {
  id: string;
  rfq_number: string;
  company_id: string;
  user_id: string;
  assigned_to?: string;
  status: RFQStatus;
  priority: "low" | "normal" | "high" | "urgent";
  currency: string;
  valid_until?: string;
  shipping_address?: Address;
  notes?: string;
  internal_notes?: string;
  responded_at?: string;
  responded_by?: string;
  expires_at?: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  // Joined
  company?: Company;
  user?: User;
  assigned_user?: User;
  items?: RFQItem[];
  quotes?: Quote[];
}

export interface RFQItem {
  id: string;
  rfq_id: string;
  product_id: string;
  variant_id?: string;
  quantity: number;
  attributes: Record<string, string>;
  target_price?: number;
  notes?: string;
  quoted_price?: number;
  quoted_min_qty?: number;
  quoted_lead_time_days?: number;
  quote_notes?: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  // Joined
  product?: Product;
  variant?: ProductVariant;
  company?: Pick<Company, "id" | "name" | "trade_name">;
}

export interface Quote {
  id: string;
  quote_number: string;
  rfq_id: string;
  company_id: string;
  created_by: string;
  currency: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  shipping_amount: number;
  total_amount: number;
  valid_until: string;
  terms_conditions?: string;
  notes?: string;
  status: "sent" | "viewed" | "accepted" | "rejected" | "expired";
  viewed_at?: string;
  accepted_at?: string;
  rejected_at?: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  // Joined
  rfq?: RFQ;
  company?: Company;
  creator?: User;
  items?: QuoteItem[];
}

export interface QuoteItem {
  id: string;
  quote_id: string;
  rfq_item_id?: string;
  product_id: string;
  variant_id?: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  tax_rate: number;
  line_total: number;
  lead_time_days?: number;
  notes?: string;
  metadata: Record<string, unknown>;
  created_at: string;
  // Joined
  product?: Product;
  variant?: ProductVariant;
  company?: Pick<Company, "id" | "name" | "trade_name">;
}

export interface Payment {
  id: string;
  order_id: string;
  payment_method: string;
  provider?: string;
  provider_payment_id?: string;
  provider_data: Record<string, unknown>;
  amount: number;
  currency: string;
  fee_amount: number;
  net_amount: number;
  status: PaymentStatus;
  processed_at?: string;
  failed_reason?: string;
  refunded_at?: string;
  refunded_amount: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface WebhookEvent {
  id: string;
  event_type: string;
  payload: Record<string, unknown>;
  source: string;
  source_event_id?: string;
  status: "pending" | "delivered" | "failed" | "retrying";
  delivery_attempts: number;
  last_attempt_at?: string;
  last_error?: string;
  delivered_at?: string;
  target_url?: string;
  response_status?: number;
  response_body?: string;
  created_at: string;
  updated_at: string;
}

export interface WebhookSubscription {
  id: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  is_active: boolean;
  description?: string;
  headers: Record<string, string>;
  retry_policy: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  user_id?: string;
  company_id?: string;
  changes?: Record<string, { old: unknown; new: unknown }>;
  metadata: Record<string, unknown>;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
  // Joined
  user?: User;
  company?: Company;
}

export interface Notification {
  id: string;
  user_id: string;
  company_id?: string;
  type: string;
  title: string;
  message?: string;
  data: Record<string, unknown>;
  read_at?: string;
  action_url?: string;
  created_at: string;
}

// ============================================
// API RESPONSE TYPES
// ============================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface FilterParams {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  search?: string;
  [key: string]: unknown;
}

// ============================================
// FORM TYPES
// ============================================

export interface CreateOrderData {
  company_id: string;
  items: Array<{
    product_id: string;
    variant_id?: string;
    quantity: number;
  }>;
  shipping_address_id?: number; // Index in company.shipping_addresses
  shipping_address?: Address;
  customer_notes?: string;
  payment_method?: "paypal" | "bank_transfer" | "credit_terms" | string;
}

export interface CreateRFQData {
  company_id: string;
  currency?: string;
  items: Array<{
    product_id: string;
    variant_id?: string;
    quantity: number;
    target_price?: number;
    notes?: string;
  }>;
  shipping_address?: Address;
  notes?: string;
  priority?: "low" | "normal" | "high" | "urgent";
  valid_until?: string;
}

export interface CreateQuoteData {
  rfq_id: string;
  company_id: string;
  items: Array<{
    rfq_item_id?: string;
    product_id: string;
    variant_id?: string;
    quantity: number;
    unit_price: number;
    discount_percent?: number;
    tax_rate?: number;
    lead_time_days?: number;
    notes?: string;
  }>;
  valid_until: string;
  terms_conditions?: string;
  notes?: string;
  shipping_amount?: number;
  discount_amount?: number;
}

export interface CreateCompanyData {
  name: string;
  trade_name?: string;
  tax_id: string;
  email: string;
  phone?: string;
  website?: string;
  billing_address: Address;
  shipping_addresses?: Address[];
  payment_terms_days?: number;
  credit_limit?: number;
  currency?: string;
  tax_exempt?: boolean;
  tax_exempt_certificate?: string;
  notes?: string;
  tags?: string[];
}

export interface CreateProductData {
  sku: string;
  name: string;
  slug?: string;
  description?: string;
  short_description?: string;
  category_id?: string;
  base_price: number;
  cost_price?: number;
  compare_at_price?: number;
  track_inventory?: boolean;
  stock_quantity?: number;
  low_stock_threshold?: number;
  allow_backorder?: boolean;
  moq?: number;
  moq_unit?: string;
  packaging_qty?: number;
  weight?: number;
  dimensions?: ProductDimensions;
  has_variants?: boolean;
  variant_options?: ProductVariantOption[];
  images?: ProductImage[];
  videos?: string[];
  documents?: string[];
  meta_title?: string;
  meta_description?: string;
  is_active?: boolean;
  is_featured?: boolean;
  visibility?: "public" | "private" | "hidden";
  created_by?: string;
}

export interface CreatePriceListData {
  name: string;
  description?: string;
  type: PriceListType;
  currency?: string;
  is_default?: boolean;
  is_active?: boolean;
  valid_from?: string;
  valid_until?: string;
  priority?: number;
  conditions?: Record<string, unknown>;
}

// ============================================
// DASHBOARD/ANALYTICS TYPES
// ============================================

export interface DashboardStats {
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  pendingRFQs: number;
  totalCompanies: number;
  activeCompanies: number;
  lowStockProducts: number;
  recentOrders: Order[];
  recentRFQs: RFQ[];
  revenueByMonth: Array<{ month: string; revenue: number }>;
  ordersByStatus: Array<{ status: OrderStatus; count: number }>;
  topProducts: Array<{ product: Product; quantity: number; revenue: number }>;
  topCompanies: Array<{ company: Company; orders: number; revenue: number }>;
}

export interface SalesReport {
  period: { from: string; to: string };
  totalOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
  ordersByDay: Array<{ date: string; orders: number; revenue: number }>;
  ordersByStatus: Array<{ status: OrderStatus; count: number; revenue: number }>;
  topProducts: Array<{ product: Product; quantity: number; revenue: number }>;
  topCategories: Array<{ category: Category; quantity: number; revenue: number }>;
  topCompanies: Array<{ company: Company; orders: number; revenue: number }>;
  paymentMethods: Array<{ method: string; count: number; revenue: number }>;
}