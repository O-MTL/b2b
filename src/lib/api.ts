import type {
  Company,
  Product,
  Order,
  RFQ,
  Quote,
  PriceList,
  CustomPrice,
  Category,
  DashboardStats,
  FilterParams,
  PaginatedResponse,
  CreateOrderData,
  CreateRFQData,
  CreateQuoteData,
  CreateCompanyData,
  CreateProductData,
  CreatePriceListData,
  CompanyUser,
  CompanyPriceList,
  WebhookSubscription,
} from "@/lib/types";
import {
  notifyLowStockProducts,
  notifyOrderCreated,
  notifyQuoteCreated,
  notifyRFQCreated,
} from "@/lib/notifications";

const supabaseAdmin = async () => {
  const { createServiceClient } = await import("@/lib/supabase/server");
  return createServiceClient();
};

// ============================================
// COMPANIES
// ============================================

export async function getCompanies(
  params: FilterParams = {}
): Promise<PaginatedResponse<Company>> {
  const supabase = await supabaseAdmin();
  const page = params.page || 1;
  const pageSize = params.pageSize || 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("companies")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.search) {
    query = query.or(
      `name.ilike.%${params.search}%,trade_name.ilike.%${params.search}%,tax_id.ilike.%${params.search}%,email.ilike.%${params.search}%`
    );
  }
  if (params.status) {
    query = query.eq("status", params.status);
  }

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: data || [],
    total: count || 0,
    page,
    pageSize,
    totalPages: Math.ceil((count || 0) / pageSize),
  };
}

export async function getCompany(id: string): Promise<Company | null> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("companies")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export async function createCompany(
  data: CreateCompanyData
): Promise<Company> {
  const supabase = await supabaseAdmin();
  const { data: company, error } = await supabase
    .from("companies")
    .insert(data)
    .select()
    .single();
  if (error) throw error;
  return company;
}

export async function updateCompany(
  id: string,
  data: Partial<CreateCompanyData>
): Promise<Company> {
  const supabase = await supabaseAdmin();
  const { data: company, error } = await supabase
    .from("companies")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return company;
}

export async function getCompanyUsers(companyId: string): Promise<CompanyUser[]> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("company_users")
    .select("*")
    .eq("company_id", companyId)
    .eq("active", true);
  if (error) throw error;
  return (data as CompanyUser[]) || [];
}

export async function inviteCompanyUser(
  companyId: string,
  email: string,
  role: CompanyUser["role"]
): Promise<void> {
  const supabase = await supabaseAdmin();
  // This would typically send an invitation email
  // For now, we'll create the user if they exist
  const { data: users } = await supabase.auth.admin.listUsers();
  const user = users.users.find((u) => u.email === email);

  if (user) {
    const { error } = await supabase.from("company_users").insert({
      company_id: companyId,
      user_id: user.id,
      role,
      invited_at: new Date().toISOString(),
      accepted_at: new Date().toISOString(),
    });
    if (error) throw error;
  }
}

export async function updateCompanyUserRole(
  companyId: string,
  userId: string,
  role: CompanyUser["role"]
): Promise<void> {
  const supabase = await supabaseAdmin();
  const { error } = await supabase
    .from("company_users")
    .update({ role })
    .eq("company_id", companyId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function removeCompanyUser(
  companyId: string,
  userId: string
): Promise<void> {
  const supabase = await supabaseAdmin();
  const { error } = await supabase
    .from("company_users")
    .update({ active: false })
    .eq("company_id", companyId)
    .eq("user_id", userId);
  if (error) throw error;
}

// ============================================
// PRODUCTS
// ============================================

export async function getProducts(
  params: FilterParams = {}
): Promise<PaginatedResponse<Product>> {
  const supabase = await supabaseAdmin();
  const page = params.page || 1;
  const pageSize = params.pageSize || 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("products")
    .select("*, category:categories(*)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.search) {
    query = query.or(
      `name.ilike.%${params.search}%,sku.ilike.%${params.search}%,description.ilike.%${params.search}%`
    );
  }
  if (params.category_id) {
    query = query.eq("category_id", params.category_id);
  }
  if (params.is_active !== undefined) {
    query = query.eq("is_active", params.is_active);
  }
  if (params.visibility) {
    query = query.eq("visibility", params.visibility);
  }

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: data || [],
    total: count || 0,
    page,
    pageSize,
    totalPages: Math.ceil((count || 0) / pageSize),
  };
}

export async function getProduct(id: string): Promise<Product | null> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("products")
    .select("*, category:categories(*), variants:product_variants(*)")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("products")
    .select("*, category:categories(*), variants:product_variants(*)")
    .eq("slug", slug)
    .single();
  if (error) throw error;
  return data;
}

export async function createProduct(
  data: CreateProductData
): Promise<Product> {
  const supabase = await supabaseAdmin();
  const slug = data.slug || data.name.toLowerCase().replace(/\s+/g, "-");
  const { data: product, error } = await supabase
    .from("products")
    .insert({ ...data, slug })
    .select()
    .single();
  if (error) throw error;
  return product;
}

export async function updateProduct(
  id: string,
  data: Partial<CreateProductData>
): Promise<Product> {
  const supabase = await supabaseAdmin();
  const { data: product, error } = await supabase
    .from("products")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return product;
}

export async function deleteProduct(id: string): Promise<void> {
  const supabase = await supabaseAdmin();
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}

export async function getCategories(): Promise<Category[]> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw error;
  return data || [];
}

// ============================================
// PRICING (B2B Core)
// ============================================

export async function getPriceLists(): Promise<PriceList[]> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("price_lists")
    .select("*, items:price_list_items(*)")
    .eq("is_active", true)
    .order("priority", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getPriceList(id: string): Promise<PriceList | null> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("price_lists")
    .select("*, items:price_list_items(*)")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export async function createPriceList(
  data: CreatePriceListData
): Promise<PriceList> {
  const supabase = await supabaseAdmin();
  const { data: priceList, error } = await supabase
    .from("price_lists")
    .insert(data)
    .select()
    .single();
  if (error) throw error;
  return priceList;
}

export async function assignPriceListToCompany(
  companyId: string,
  priceListId: string,
  isPrimary = false
): Promise<CompanyPriceList> {
  const supabase = await supabaseAdmin();
  
  // If primary, unset other primary
  if (isPrimary) {
    await supabase
      .from("company_price_lists")
      .update({ is_primary: false })
      .eq("company_id", companyId);
  }

  const { data, error } = await supabase
    .from("company_price_lists")
    .insert({ company_id: companyId, price_list_id: priceListId, is_primary: isPrimary })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getCompanyPriceLists(companyId: string): Promise<CompanyPriceList[]> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("company_price_lists")
    .select("*, price_list:price_lists(*)")
    .eq("company_id", companyId);
  if (error) throw error;
  return data || [];
}

export async function setCustomPrice(
  data: Omit<CustomPrice, "id" | "created_at" | "updated_at" | "created_by">
): Promise<CustomPrice> {
  const supabase = await supabaseAdmin();
  const { data: customPrice, error } = await supabase
    .from("custom_prices")
    .upsert(data, { onConflict: "company_id,product_id,variant_id,min_qty" })
    .select()
    .single();
  if (error) throw error;
  return customPrice;
}

export async function getCustomPrices(companyId: string): Promise<CustomPrice[]> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("custom_prices")
    .select("*, product:products(*), variant:product_variants(*)")
    .eq("company_id", companyId);
  if (error) throw error;
  return data || [];
}

export async function getEffectivePrice(
  companyId: string,
  productId: string,
  variantId: string | null,
  quantity: number
): Promise<number> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase.rpc("get_effective_price", {
    p_company_id: companyId,
    p_product_id: productId,
    p_variant_id: variantId,
    p_quantity: quantity,
  });
  if (error) throw error;
  return data || 0;
}

// ============================================
// ORDERS
// ============================================

export class OrderValidationError extends Error {}

export async function getOrders(
  params: FilterParams & { company_id?: string; user_id?: string } = {}
): Promise<PaginatedResponse<Order>> {
  const supabase = await supabaseAdmin();
  const page = params.page || 1;
  const pageSize = params.pageSize || 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("orders")
    .select(
      "*, company:companies(*), items:order_items(*, product:products(*), variant:product_variants(*))",
      { count: "exact" }
    )
    .order("ordered_at", { ascending: false })
    .range(from, to);

  if (params.company_id) {
    query = query.eq("company_id", params.company_id);
  }
  if (params.user_id) {
    query = query.eq("user_id", params.user_id);
  }
  if (params.status) {
    query = query.eq("status", params.status);
  }
  if (params.search) {
    query = query.or(
      `order_number.ilike.%${params.search}%,company.name.ilike.%${params.search}%`
    );
  }

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: data || [],
    total: count || 0,
    page,
    pageSize,
    totalPages: Math.ceil((count || 0) / pageSize),
  };
}

export async function getOrder(id: string): Promise<Order | null> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "*, company:companies(*), items:order_items(*, product:products(*), variant:product_variants(*)), payments:payments(*)"
    )
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export async function createOrder(
  data: CreateOrderData,
  userId: string
): Promise<Order> {
  const supabase = await supabaseAdmin();

  const { data: company, error: companyError } = await supabase
    .from("companies")
    .select("billing_address, shipping_addresses, currency")
    .eq("id", data.company_id)
    .single();

  if (companyError) throw companyError;
  if (!company) throw new Error("Company not found");

  const shippingAddresses = Array.isArray(company.shipping_addresses) ? company.shipping_addresses : [];
  const customShippingAddress =
    data.shipping_address && data.shipping_address.street?.trim()
      ? data.shipping_address
      : undefined;
  const shippingAddress =
    customShippingAddress ??
    (data.shipping_address_id === undefined
      ? company.billing_address
      : shippingAddresses[data.shipping_address_id]);
  if (!shippingAddress) throw new OrderValidationError("Shipping address not found");

  const billingAddress =
    company.billing_address && typeof company.billing_address === "object" && company.billing_address.street
      ? company.billing_address
      : shippingAddress;

  let subtotal = 0;
  const orderItems: Array<Record<string, unknown>> = [];
  const stockUpdates: Array<{
    productId: string;
    variantId?: string;
    name: string;
    sku: string;
    nextStock: number;
    lowStockThreshold: number;
  }> = [];

  for (const item of data.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new OrderValidationError("Order quantities must be positive integers");
    }

    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id, sku, name, moq, track_inventory, stock_quantity, low_stock_threshold, allow_backorder, is_active, visibility")
      .eq("id", item.product_id)
      .single();
    if (productError) throw productError;
    if (!product.is_active || product.visibility === "hidden") {
      throw new OrderValidationError(`Product ${product.name} is unavailable`);
    }
    if (item.quantity < (product.moq || 1)) {
      throw new OrderValidationError(`${product.name} requires a minimum quantity of ${product.moq || 1}`);
    }

    let itemName = product.name;
    let itemSku = product.sku;
    let itemAttributes: Record<string, string> = {};
    let inventoryQuantity = product.stock_quantity;
    let lowStockThreshold = product.low_stock_threshold ?? 5;
    let allowBackorder = product.allow_backorder;

    if (item.variant_id) {
      const { data: variant, error: variantError } = await supabase
        .from("product_variants")
        .select("sku, name, attributes, stock_quantity, low_stock_threshold, allow_backorder, is_active")
        .eq("id", item.variant_id)
        .eq("product_id", item.product_id)
        .single();
      if (variantError) throw variantError;
      if (!variant.is_active) throw new OrderValidationError(`Variant ${variant.name} is unavailable`);
      itemName = `${product.name} - ${variant.name}`;
      itemSku = variant.sku;
      itemAttributes = variant.attributes || {};
      inventoryQuantity = variant.stock_quantity;
      lowStockThreshold = variant.low_stock_threshold ?? 5;
      allowBackorder = variant.allow_backorder;
    }

    if (product.track_inventory && inventoryQuantity < item.quantity && !allowBackorder) {
      throw new OrderValidationError(`Insufficient stock for ${itemName}`);
    }

    if (product.track_inventory) {
      stockUpdates.push({
        productId: item.product_id,
        variantId: item.variant_id,
        name: itemName,
        sku: itemSku,
        nextStock: Math.max(0, inventoryQuantity - item.quantity),
        lowStockThreshold,
      });
    }

    const price = await getEffectivePrice(
      data.company_id,
      item.product_id,
      item.variant_id || null,
      item.quantity
    );
    if (!Number.isFinite(price) || price < 0) throw new OrderValidationError(`Invalid price for ${itemName}`);
    const lineTotal = price * item.quantity;
    subtotal += lineTotal;

    orderItems.push({
      product_id: item.product_id,
      variant_id: item.variant_id,
      sku: itemSku,
      name: itemName,
      attributes: itemAttributes,
      quantity: item.quantity,
      unit_price: price,
      discount_percent: 0,
      discount_amount: 0,
      tax_rate: 0,
      tax_amount: 0,
      line_total: lineTotal,
      fulfilled_quantity: 0,
      shipped_quantity: 0,
      metadata: {},
    });
  }

  if (subtotal <= 0) throw new OrderValidationError("Order total must be greater than zero");

  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      company_id: data.company_id,
      user_id: userId,
      status: "pending_approval",
      payment_status: "pending",
      currency: company.currency || "USD",
      subtotal,
      discount_amount: 0,
      tax_amount: 0,
      shipping_amount: 0,
      total_amount: subtotal,
      billing_address: billingAddress,
      shipping_address: shippingAddress,
      customer_notes: data.customer_notes,
      payment_method: data.payment_method,
    })
    .select()
    .single();

  if (error) throw error;

  // Insert order items
  const itemsToInsert = orderItems.map((item) => ({
    order_id: order.id,
    ...item,
  }));

  const { error: itemsError } = await supabase
    .from("order_items")
    .insert(itemsToInsert);
  if (itemsError) {
    const { error: cleanupError } = await supabase.from("orders").delete().eq("id", order.id);
    if (cleanupError) console.error("Could not remove incomplete order:", cleanupError);
    throw itemsError;
  }

  // Deduct stock for tracked products/variants
  for (const stockUpdate of stockUpdates) {
    if (stockUpdate.variantId) {
      await supabase
        .from("product_variants")
        .update({ stock_quantity: stockUpdate.nextStock })
        .eq("id", stockUpdate.variantId);
    } else {
      await supabase
        .from("products")
        .update({ stock_quantity: stockUpdate.nextStock })
        .eq("id", stockUpdate.productId);
    }
  }

  const savedOrder = await getOrder(order.id);
  if (!savedOrder) throw new Error("Order was created but could not be reloaded");

  void notifyOrderCreated(savedOrder).catch((err) =>
    console.error("Order created notification failed:", err)
  );

  const lowStockItems = stockUpdates
    .filter((u) => u.nextStock <= u.lowStockThreshold)
    .map((u) => ({
      id: u.productId,
      name: u.name,
      sku: u.sku,
      stockQuantity: u.nextStock,
      lowStockThreshold: u.lowStockThreshold,
    }));

  if (lowStockItems.length > 0) {
    void notifyLowStockProducts(lowStockItems).catch((err) =>
      console.error("Low stock alert notification failed:", err)
    );
  }

  return savedOrder;
}

export async function updateOrderStatus(
  id: string,
  status: Order["status"],
  userId: string
): Promise<Order> {
  const supabase = await supabaseAdmin();
  const updates: Record<string, unknown> = { status };

  if (status === "approved") {
    updates.approved_at = new Date().toISOString();
    updates.approved_by = userId;
  } else if (status === "shipped") {
    updates.shipped_at = new Date().toISOString();
  } else if (status === "delivered") {
    updates.delivered_at = new Date().toISOString();
  } else if (status === "cancelled") {
    updates.cancelled_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from("orders")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ============================================
// RFQ (Request for Quote)
// ============================================

export async function getRFQs(
  params: FilterParams & { company_id?: string; assigned_to?: string } = {}
): Promise<PaginatedResponse<RFQ>> {
  const supabase = await supabaseAdmin();
  const page = params.page || 1;
  const pageSize = params.pageSize || 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("rfqs")
    .select(
      "*, company:companies(*), items:rfq_items(*, product:products(*), variant:product_variants(*))",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.company_id) {
    query = query.eq("company_id", params.company_id);
  }
  if (params.assigned_to) {
    query = query.eq("assigned_to", params.assigned_to);
  }
  if (params.status) {
    query = query.eq("status", params.status);
  }

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: data || [],
    total: count || 0,
    page,
    pageSize,
    totalPages: Math.ceil((count || 0) / pageSize),
  };
}

export async function getRFQ(id: string): Promise<RFQ | null> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("rfqs")
    .select(
      "*, company:companies(*), items:rfq_items(*, product:products(*), variant:product_variants(*)), quotes:quotes(*)"
    )
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export async function createRFQ(
  data: CreateRFQData,
  userId: string
): Promise<RFQ> {
  const supabase = await supabaseAdmin();

  const { data: rfq, error } = await supabase
    .from("rfqs")
    .insert({
      company_id: data.company_id,
      user_id: userId,
      status: "open",
      priority: data.priority || "normal",
      currency: data.currency || "USD",
      shipping_address: data.shipping_address,
      notes: data.notes,
      valid_until: data.valid_until,
      expires_at: data.valid_until,
    })
    .select()
    .single();

  if (error) throw error;

  // Insert RFQ items
  const itemsToInsert = data.items.map((item) => ({
    rfq_id: rfq.id,
    ...item,
  }));

  const { error: itemsError } = await supabase
    .from("rfq_items")
    .insert(itemsToInsert);
  if (itemsError) {
    const { error: cleanupError } = await supabase.from("rfqs").delete().eq("id", rfq.id);
    if (cleanupError) console.error("Could not remove incomplete RFQ:", cleanupError);
    throw itemsError;
  }

  // Send RFQ notification (in-app + email, non-blocking)
  const rfqData = await getRFQ(rfq.id);
  if (rfqData) {
    void notifyRFQCreated(rfqData, data.items.length).catch((err) =>
      console.error("RFQ notification failed:", err)
    );
  }

  return rfqData as RFQ;
}

export async function updateRFQStatus(
  id: string,
  status: RFQ["status"],
  userId: string
): Promise<RFQ> {
  const supabase = await supabaseAdmin();
  const updates: Record<string, unknown> = { status };

  if (status === "quoted") {
    updates.responded_at = new Date().toISOString();
    updates.responded_by = userId;
  }

  const { data, error } = await supabase
    .from("rfqs")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function assignRFQ(rfqId: string, userId: string): Promise<RFQ> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("rfqs")
    .update({ assigned_to: userId })
    .eq("id", rfqId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ============================================
// QUOTES
// ============================================

export async function createQuote(
  data: CreateQuoteData,
  userId: string
): Promise<Quote> {
  const supabase = await supabaseAdmin();

  const subtotal = data.items.reduce(
    (sum, item) => sum + item.unit_price * item.quantity,
    0
  );
  const taxAmount = data.items.reduce(
    (sum, item) => sum + (item.unit_price * item.quantity * (item.tax_rate || 0)) / 100,
    0
  );
  const totalAmount =
    subtotal +
    taxAmount +
    (data.shipping_amount || 0) -
    (data.discount_amount || 0);

  const { data: quote, error } = await supabase
    .from("quotes")
    .insert({
      rfq_id: data.rfq_id,
      company_id: data.company_id,
      created_by: userId,
      currency: "USD",
      subtotal,
      discount_amount: data.discount_amount || 0,
      tax_amount: taxAmount,
      shipping_amount: data.shipping_amount || 0,
      total_amount: totalAmount,
      valid_until: data.valid_until,
      terms_conditions: data.terms_conditions,
      notes: data.notes,
      status: "sent",
    })
    .select()
    .single();

  if (error) throw error;

  // Insert quote items
  const itemsToInsert = data.items.map((item) => ({
    quote_id: quote.id,
    ...item,
    line_total: item.unit_price * item.quantity,
  }));

  const { error: itemsError } = await supabase
    .from("quote_items")
    .insert(itemsToInsert);
  if (itemsError) throw itemsError;

  // Update RFQ status
  await supabase
    .from("rfqs")
    .update({ status: "quoted", responded_at: new Date().toISOString(), responded_by: userId })
    .eq("id", data.rfq_id);

  // Send quote notification (in-app + email, non-blocking)
  const quoteData = await getQuote(quote.id);
  if (quoteData) {
    void notifyQuoteCreated(quoteData).catch((err) =>
      console.error("Quote notification failed:", err)
    );
  }

  return quoteData as Quote;
}

export async function getQuote(id: string): Promise<Quote | null> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("quotes")
    .select(
      "*, rfq:rfqs(*), company:companies(*), items:quote_items(*, product:products(*), variant:product_variants(*))"
    )
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as Quote | null;
}

export async function acceptQuote(quoteId: string): Promise<Quote> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("quotes")
    .update({ status: "accepted", accepted_at: new Date().toISOString() })
    .eq("id", quoteId)
    .select()
    .single();
  if (error) throw error;

  // TODO: Create order from quote
  return data;
}

// ============================================
// PAYMENTS (PayPal)
// ============================================

export async function createPayment(
  orderId: string,
  providerPaymentId: string,
  providerData: Record<string, unknown>,
  amount: number,
  feeAmount: number = 0
) {
  const supabase = await supabaseAdmin();
  const netAmount = amount - feeAmount;

  const { data, error } = await supabase
    .from("payments")
    .insert({
      order_id: orderId,
      payment_method: "paypal",
      provider: "paypal",
      provider_payment_id: providerPaymentId,
      provider_data: providerData,
      amount,
      fee_amount: feeAmount,
      net_amount: netAmount,
      status: "paid",
      processed_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw error;

  // Update order payment status
  const { error: orderUpdateError } = await supabase
    .from("orders")
    .update({
      payment_status: "paid",
      payment_reference: providerPaymentId,
      paid_at: new Date().toISOString(),
    })
    .eq("id", orderId);
  if (orderUpdateError) throw orderUpdateError;

  return data;
}

// ============================================
// WEBHOOKS (ERP Integration)
// ============================================

export async function createWebhookEvent(
  eventType: string,
  payload: Record<string, unknown>,
  source = "internal",
  sourceEventId?: string
) {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("webhook_events")
    .insert({
      event_type: eventType,
      payload,
      source,
      source_event_id: sourceEventId,
      status: "pending",
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getWebhookSubscriptions(): Promise<WebhookSubscription[]> {
  const supabase = await supabaseAdmin();
  const { data, error } = await supabase
    .from("webhook_subscriptions")
    .select("*")
    .eq("is_active", true);
  if (error) throw error;
  return data || [];
}

export async function processWebhookEvents() {
  const supabase = await supabaseAdmin();
  const subscriptions = await getWebhookSubscriptions();

  // Get pending events
  const { data: events } = await supabase
    .from("webhook_events")
    .select("*")
    .eq("status", "pending")
    .lt("delivery_attempts", 5)
    .order("created_at")
    .limit(50);

  if (!events) return;

  for (const event of events) {
    const matchingSubscriptions = subscriptions.filter((sub) =>
      sub.events.includes(event.event_type)
    );

    for (const sub of matchingSubscriptions) {
      try {
        const response = await fetch(sub.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Webhook-Signature": sub.secret, // In production, use proper HMAC
            ...sub.headers,
          },
          body: JSON.stringify(event.payload),
        });

        if (response.ok) {
          await supabase
            .from("webhook_events")
            .update({
              status: "delivered",
              delivered_at: new Date().toISOString(),
              target_url: sub.url,
              response_status: response.status,
            })
            .eq("id", event.id);
        } else {
          throw new Error(`HTTP ${response.status}`);
        }
      } catch (err) {
        await supabase
          .from("webhook_events")
          .update({
            status: "retrying",
            delivery_attempts: event.delivery_attempts + 1,
            last_attempt_at: new Date().toISOString(),
            last_error: err instanceof Error ? err.message : "Unknown error",
            target_url: sub.url,
          })
          .eq("id", event.id);
      }
    }
  }
}

// ============================================
// DASHBOARD STATS
// ============================================

export async function getDashboardStats(): Promise<DashboardStats> {
  const supabase = await supabaseAdmin();

  const [
    { count: totalOrders },
    { count: totalCompanies },
    { count: activeCompanies },
    { count: pendingOrders },
    { count: pendingRFQs },
    { data: recentOrders },
    { data: recentRFQs },
    { data: lowStockProducts },
  ] = await Promise.all([
    supabase.from("orders").select("*", { count: "exact", head: true }),
    supabase.from("companies").select("*", { count: "exact", head: true }),
    supabase
      .from("companies")
      .select("*", { count: "exact", head: true })
      .eq("status", "active"),
    supabase
      .from("orders")
      .select("*", { count: "exact", head: true })
      .in("status", ["draft", "pending_approval"]),
    supabase
      .from("rfqs")
      .select("*", { count: "exact", head: true })
      .eq("status", "open"),
    supabase
      .from("orders")
      .select("*, company:companies(name, trade_name)")
      .order("ordered_at", { ascending: false })
      .limit(5),
    supabase
      .from("rfqs")
      .select("*, company:companies(name, trade_name)")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("products")
      .select("id, stock_quantity, low_stock_threshold")
      .eq("track_inventory", true),
  ]);

  const lowStockCount =
    lowStockProducts?.filter((p) => p.stock_quantity <= p.low_stock_threshold).length || 0;

  // Revenue calculation (simplified)
  const { data: revenueData } = await supabase
    .from("orders")
    .select("total_amount, ordered_at")
    .eq("payment_status", "paid")
    .gte("ordered_at", new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString());

  const revenueByMonth = revenueData?.reduce((acc, order) => {
    const month = order.ordered_at.slice(0, 7); // YYYY-MM
    acc[month] = (acc[month] || 0) + order.total_amount;
    return acc;
  }, {} as Record<string, number>) || {};

  return {
    totalOrders: totalOrders || 0,
    totalRevenue: revenueData?.reduce((sum, o) => sum + o.total_amount, 0) || 0,
    pendingOrders: pendingOrders || 0,
    pendingRFQs: pendingRFQs || 0,
    totalCompanies: totalCompanies || 0,
    activeCompanies: activeCompanies || 0,
    lowStockProducts: lowStockCount,
    recentOrders: recentOrders || [],
    recentRFQs: recentRFQs || [],
    revenueByMonth: Object.entries(revenueByMonth).map(([month, revenue]) => ({
      month,
      revenue,
    })),
    ordersByStatus: [],
    topProducts: [],
    topCompanies: [],
  };
}