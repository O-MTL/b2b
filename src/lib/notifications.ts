import { sendEmail } from "@/lib/email/send";
import { orderConfirmationEmail } from "@/lib/email/templates/order-confirmation";
import { orderStatusUpdateEmail } from "@/lib/email/templates/order-status-update";
import { rfqNotificationEmail } from "@/lib/email/templates/rfq-notification";
import { quoteNotificationEmail } from "@/lib/email/templates/quote-notification";
import { lowStockAlertEmail, type LowStockAlertItem } from "@/lib/email/templates/low-stock-alert";
import { createServiceClient } from "@/lib/supabase/server";
import { isPlatformAdminUser } from "@/lib/admin-api";
import { formatCurrency } from "@/lib/utils";
import type { Order, Quote, RFQ } from "@/lib/types";

export interface NotificationSettings {
  orderEmail: boolean;
  rfqEmail: boolean;
  quoteEmail: boolean;
  lowStockEmail: boolean;
  weeklyReport: boolean;
}

const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  orderEmail: true,
  rfqEmail: true,
  quoteEmail: true,
  lowStockEmail: true,
  weeklyReport: false,
};

export async function getNotificationSettings(): Promise<NotificationSettings> {
  try {
    const supabase = await createServiceClient();
    const { data, error } = await supabase
      .from("settings")
      .select("notifications")
      .eq("id", "global")
      .maybeSingle();

    if (error || !data?.notifications) {
      return DEFAULT_NOTIFICATION_SETTINGS;
    }

    return {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...(data.notifications as Partial<NotificationSettings>),
    };
  } catch {
    return DEFAULT_NOTIFICATION_SETTINGS;
  }
}

export interface InAppNotificationPayload {
  userId: string;
  companyId?: string | null;
  type: string;
  title: string;
  message?: string;
  actionUrl?: string;
  data?: Record<string, unknown>;
}

export async function createNotification(payload: InAppNotificationPayload) {
  const supabase = await createServiceClient();
  const { error } = await supabase.from("notifications").insert({
    user_id: payload.userId,
    company_id: payload.companyId || null,
    type: payload.type,
    title: payload.title,
    message: payload.message || null,
    action_url: payload.actionUrl || null,
    data: payload.data || {},
  });
  if (error) {
    console.error("[Notifications] Failed to insert in-app notification:", error.message);
  }
}

export async function notifyUsers(
  userIds: string[],
  payload: Omit<InAppNotificationPayload, "userId">
) {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  if (uniqueIds.length === 0) return;

  const supabase = await createServiceClient();
  const rows = uniqueIds.map((userId) => ({
    user_id: userId,
    company_id: payload.companyId || null,
    type: payload.type,
    title: payload.title,
    message: payload.message || null,
    action_url: payload.actionUrl || null,
    data: payload.data || {},
  }));

  const { error } = await supabase.from("notifications").insert(rows);
  if (error) {
    console.error("[Notifications] Failed to insert bulk notifications:", error.message);
  }
}

async function getAdminUserIds(): Promise<string[]> {
  try {
    const supabase = await createServiceClient();
    const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (error || !data?.users) return [];
    return data.users.filter((u) => isPlatformAdminUser(u)).map((u) => u.id);
  } catch {
    return [];
  }
}

async function getCompanyMemberUserIds(
  companyId: string,
  roles?: string[]
): Promise<string[]> {
  const supabase = await createServiceClient();
  let query = supabase
    .from("company_users")
    .select("user_id")
    .eq("company_id", companyId)
    .eq("active", true);

  if (roles && roles.length > 0) {
    query = query.in("role", roles);
  }

  const { data, error } = await query;
  if (error || !data) return [];
  return [...new Set(data.map((row) => row.user_id).filter(Boolean))];
}

async function getAdminEmails(adminUserIds: string[]): Promise<string[]> {
  if (adminUserIds.length === 0) return [];
  try {
    const supabase = await createServiceClient();
    const { data, error } = await supabase.auth.admin.listUsers();
    if (error || !data?.users) return [];
    const idSet = new Set(adminUserIds);
    return data.users
      .filter((u) => idSet.has(u.id) && typeof u.email === "string" && u.email)
      .map((u) => u.email as string);
  } catch {
    return [];
  }
}

export async function sendOrderConfirmation({
  to,
  orderNumber,
  companyName,
  totalAmount,
  currency,
  orderedAt,
  paymentMethod,
  status,
}: {
  to: string;
  orderNumber: string;
  companyName: string;
  totalAmount: number;
  currency: string;
  orderedAt: string;
  paymentMethod?: string;
  status?: string;
}) {
  if (!to || !process.env.RESEND_API_KEY) {
    return;
  }

  const settings = await getNotificationSettings();
  if (!settings.orderEmail) return;

  const { html, text, subject, to: emailTo } = orderConfirmationEmail({
    to,
    orderNumber,
    companyName,
    totalAmount,
    currency,
    orderedAt,
    paymentMethod,
    status,
  });

  await sendEmail({ to: emailTo, subject, html, text });
}

export async function sendOrderStatusUpdate({
  to,
  orderNumber,
  orderId,
  companyName,
  status,
  paymentStatus,
  totalAmount,
  currency,
  event = "status",
}: {
  to: string;
  orderNumber: string;
  orderId: string;
  companyName: string;
  status: string;
  paymentStatus?: string;
  totalAmount: number;
  currency: string;
  event?: "status" | "paid";
}) {
  if (!to || !process.env.RESEND_API_KEY) {
    return;
  }

  const settings = await getNotificationSettings();
  if (!settings.orderEmail) return;

  const { html, text, subject, to: emailTo } = orderStatusUpdateEmail({
    to,
    orderNumber,
    orderId,
    companyName,
    status,
    paymentStatus,
    totalAmount,
    currency,
    event,
  });

  await sendEmail({ to: emailTo, subject, html, text });
}

export async function sendRFQNotification({
  to,
  rfqNumber,
  companyName,
  status,
  itemsCount,
  totalAmount,
  currency,
  validUntil,
}: {
  to: string;
  rfqNumber: string;
  companyName: string;
  status: "open" | "quoted" | "accepted" | "rejected" | "expired";
  itemsCount: number;
  totalAmount?: number;
  currency?: string;
  validUntil?: string;
}) {
  if (!to || !process.env.RESEND_API_KEY) {
    return;
  }

  const settings = await getNotificationSettings();
  if (!settings.rfqEmail) return;

  const { html, text, subject, to: emailTo } = rfqNotificationEmail({
    to,
    rfqNumber,
    companyName,
    status,
    itemsCount,
    totalAmount,
    currency,
    validUntil,
  });

  await sendEmail({ to: emailTo, subject, html, text });
}

export async function sendQuoteNotification({
  to,
  quoteNumber,
  rfqNumber,
  companyName,
  status,
  totalAmount,
  currency,
  validUntil,
  termsConditions,
}: {
  to: string;
  quoteNumber: string;
  rfqNumber: string;
  companyName: string;
  status: "sent" | "viewed" | "accepted" | "rejected" | "expired";
  totalAmount: number;
  currency: string;
  validUntil: string;
  termsConditions?: string;
}) {
  if (!to || !process.env.RESEND_API_KEY) {
    return;
  }

  const settings = await getNotificationSettings();
  if (!settings.quoteEmail) return;

  const { html, text, subject, to: emailTo } = quoteNotificationEmail({
    to,
    quoteNumber,
    rfqNumber,
    companyName,
    status,
    totalAmount,
    currency,
    validUntil,
    termsConditions,
  });

  await sendEmail({ to: emailTo, subject, html, text });
}

const ORDER_STATUS_TITLES: Record<string, string> = {
  approved: "Pedido aprobado",
  processing: "Pedido en procesamiento",
  shipped: "Pedido enviado",
  delivered: "Pedido entregado",
  cancelled: "Pedido cancelado",
  refunded: "Pedido reembolsado",
};

export async function notifyOrderCreated(order: Order) {
  const companyName = order.company?.trade_name || order.company?.name || "Empresa";
  const formattedTotal = formatCurrency(Number(order.total_amount || 0), order.currency || "USD");

  // 1. In-app notification for the buyer who placed the order
  if (order.user_id) {
    await createNotification({
      userId: order.user_id,
      companyId: order.company_id,
      type: "order_placed",
      title: `Pedido ${order.order_number} recibido`,
      message: `Tu pedido por ${formattedTotal} fue registrado y está ${
        order.status === "pending_approval" ? "pendiente de aprobación" : "en proceso"
      }.`,
      actionUrl: `/orders/${order.id}`,
      data: { order_id: order.id, order_number: order.order_number, status: order.status },
    });
  }

  // 2. In-app notification for platform admins & same-company managers/admins
  const [platformAdminIds, companyApproverIds] = await Promise.all([
    getAdminUserIds(),
    getCompanyMemberUserIds(order.company_id, ["admin", "manager"]),
  ]);
  const otherPlatformAdmins = platformAdminIds.filter((uid) => uid !== order.user_id);
  const otherCompanyApprovers = companyApproverIds.filter(
    (uid) => uid !== order.user_id && !platformAdminIds.includes(uid)
  );

  if (otherPlatformAdmins.length > 0) {
    await notifyUsers(otherPlatformAdmins, {
      companyId: order.company_id,
      type: order.status === "pending_approval" ? "order_pending_approval" : "order_placed",
      title:
        order.status === "pending_approval"
          ? `Pedido ${order.order_number} pendiente de aprobación`
          : `Nuevo pedido ${order.order_number}`,
      message: `${companyName} realizó un pedido por ${formattedTotal}.`,
      actionUrl: `/admin/orders/${order.id}`,
      data: { order_id: order.id, order_number: order.order_number, status: order.status },
    });
  }

  if (otherCompanyApprovers.length > 0 && order.status === "pending_approval") {
    await notifyUsers(otherCompanyApprovers, {
      companyId: order.company_id,
      type: "order_pending_approval",
      title: `Pedido ${order.order_number} pendiente de aprobación`,
      message: `Un miembro de ${companyName} realizó un pedido por ${formattedTotal} que requiere tu aprobación.`,
      actionUrl: `/orders/${order.id}`,
      data: { order_id: order.id, order_number: order.order_number, status: order.status },
    });
  }

  // 3. Confirmation email (respects settings.notifications.orderEmail)
  if (order.company?.email) {
    await sendOrderConfirmation({
      to: order.company.email,
      orderNumber: order.order_number,
      companyName,
      totalAmount: Number(order.total_amount || 0),
      currency: order.currency || "USD",
      orderedAt: order.ordered_at,
      paymentMethod: order.payment_method,
      status: order.status,
    });
  }
}

export async function notifyOrderStatusChanged(order: Order) {
  const companyName = order.company?.trade_name || order.company?.name || "Empresa";
  const formattedTotal = formatCurrency(Number(order.total_amount || 0), order.currency || "USD");
  const statusTitle = ORDER_STATUS_TITLES[order.status] || `Pedido ${order.status}`;

  const recipients = await getCompanyMemberUserIds(order.company_id);
  if (order.user_id && !recipients.includes(order.user_id)) {
    recipients.push(order.user_id);
  }

  await notifyUsers(recipients, {
    companyId: order.company_id,
    type: `order_${order.status}`,
    title: `${statusTitle}: ${order.order_number}`,
    message: `El pedido ${order.order_number} (${formattedTotal}) cambió a estado "${statusTitle.replace("Pedido ", "")}".`,
    actionUrl: `/orders/${order.id}`,
    data: { order_id: order.id, order_number: order.order_number, status: order.status },
  });

  if (order.company?.email) {
    await sendOrderStatusUpdate({
      to: order.company.email,
      orderNumber: order.order_number,
      orderId: order.id,
      companyName,
      status: order.status,
      paymentStatus: order.payment_status,
      totalAmount: Number(order.total_amount || 0),
      currency: order.currency || "USD",
      event: "status",
    });
  }
}

export async function notifyOrderPaid(order: Order) {
  const companyName = order.company?.trade_name || order.company?.name || "Empresa";
  const formattedTotal = formatCurrency(Number(order.total_amount || 0), order.currency || "USD");

  const companyMembers = await getCompanyMemberUserIds(order.company_id);
  const adminIds = await getAdminUserIds();
  const recipients = [...new Set([...companyMembers, ...adminIds, ...(order.user_id ? [order.user_id] : [])])];

  await notifyUsers(recipients, {
    companyId: order.company_id,
    type: "order_paid",
    title: `Pago confirmado: ${order.order_number}`,
    message: `Se registró el pago de ${formattedTotal} para el pedido ${order.order_number}.`,
    actionUrl: `/orders/${order.id}`,
    data: { order_id: order.id, order_number: order.order_number, payment_status: "paid" },
  });

  if (order.company?.email) {
    await sendOrderStatusUpdate({
      to: order.company.email,
      orderNumber: order.order_number,
      orderId: order.id,
      companyName,
      status: order.status,
      paymentStatus: "paid",
      totalAmount: Number(order.total_amount || 0),
      currency: order.currency || "USD",
      event: "paid",
    });
  }
}

export async function notifyLowStockProducts(items: LowStockAlertItem[]) {
  if (items.length === 0) return;

  const adminIds = await getAdminUserIds();
  const summary =
    items.length === 1
      ? `${items[0].name} (${items[0].sku}) tiene solo ${items[0].stockQuantity} en stock.`
      : `${items.length} productos están por debajo de su stock mínimo: ${items
          .slice(0, 2)
          .map((i) => `${i.sku} (${i.stockQuantity})`)
          .join(", ")}.`;

  await notifyUsers(adminIds, {
    type: "low_stock",
    title:
      items.length === 1
        ? `Stock bajo: ${items[0].sku}`
        : `Alerta de stock bajo (${items.length} productos)`,
    message: summary,
    actionUrl: "/admin/products",
    data: { products: items.map((i) => ({ id: i.id, sku: i.sku, stock: i.stockQuantity })) },
  });

  const settings = await getNotificationSettings();
  if (!settings.lowStockEmail || !process.env.RESEND_API_KEY) return;

  const adminEmails = await getAdminEmails(adminIds);
  for (const email of adminEmails) {
    const mail = lowStockAlertEmail({ to: email, items });
    await sendEmail(mail);
  }
}

export async function notifyRFQCreated(rfq: RFQ, itemsCount: number) {
  const companyName = rfq.company?.trade_name || rfq.company?.name || "Empresa";
  const adminIds = await getAdminUserIds();

  await notifyUsers(adminIds, {
    companyId: rfq.company_id,
    type: "rfq_received",
    title: `Nueva RFQ ${rfq.rfq_number}`,
    message: `${companyName} solicitó cotización para ${itemsCount} ${itemsCount === 1 ? "producto" : "productos"}.`,
    actionUrl: `/admin/rfqs/${rfq.id}`,
    data: { rfq_id: rfq.id, rfq_number: rfq.rfq_number },
  });

  if (rfq.company?.email) {
    await sendRFQNotification({
      to: rfq.company.email,
      rfqNumber: rfq.rfq_number,
      companyName,
      status: rfq.status,
      itemsCount,
    });
  }
}

export async function notifyQuoteCreated(quote: Quote) {
  const companyName = quote.company?.trade_name || quote.company?.name || "Empresa";
  const formattedTotal = formatCurrency(Number(quote.total_amount || 0), quote.currency || "USD");
  const companyMembers = await getCompanyMemberUserIds(quote.company_id);

  await notifyUsers(companyMembers, {
    companyId: quote.company_id,
    type: "quote_ready",
    title: `Cotización ${quote.quote_number} disponible`,
    message: `Recibiste una nueva cotización por ${formattedTotal}.`,
    actionUrl: `/quotes/${quote.id}`,
    data: { quote_id: quote.id, quote_number: quote.quote_number },
  });

  if (quote.company?.email) {
    await sendQuoteNotification({
      to: quote.company.email,
      quoteNumber: quote.quote_number,
      rfqNumber: quote.rfq?.rfq_number || quote.rfq_id || "",
      companyName,
      status: "sent",
      totalAmount: Number(quote.total_amount || 0),
      currency: quote.currency || "USD",
      validUntil: quote.valid_until,
      termsConditions: quote.terms_conditions,
    });
  }
}

export async function notifyQuoteAccepted(quote: {
  id: string;
  quote_number: string;
  company_id: string;
  company?: { name?: string; trade_name?: string | null } | null;
}, order: { id: string; order_number: string; total_amount: number; currency: string }) {
  const companyName = quote.company?.trade_name || quote.company?.name || "Empresa";
  const formattedTotal = formatCurrency(Number(order.total_amount || 0), order.currency || "USD");
  const adminIds = await getAdminUserIds();

  await notifyUsers(adminIds, {
    companyId: quote.company_id,
    type: "quote_accepted",
    title: `Cotización ${quote.quote_number} aceptada`,
    message: `${companyName} aceptó la cotización y generó el pedido ${order.order_number} (${formattedTotal}).`,
    actionUrl: `/admin/orders/${order.id}`,
    data: { quote_id: quote.id, order_id: order.id, order_number: order.order_number },
  });
}
