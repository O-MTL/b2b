import { formatCurrency } from "@/lib/utils";

export interface OrderStatusUpdateData {
  to: string;
  orderNumber: string;
  orderId: string;
  companyName: string;
  status: string;
  paymentStatus?: string;
  totalAmount: number;
  currency: string;
  event?: "status" | "paid";
}

const STATUS_META: Record<string, { label: string; headline: string; badgeBg: string; badgeText: string }> = {
  approved: {
    label: "Aprobado",
    headline: "Tu pedido ha sido aprobado",
    badgeBg: "#dbeafe",
    badgeText: "#1e40af",
  },
  processing: {
    label: "En Procesamiento",
    headline: "Estamos preparando tu pedido",
    badgeBg: "#e0e7ff",
    badgeText: "#3730a3",
  },
  shipped: {
    label: "Enviado",
    headline: "Tu pedido está en camino",
    badgeBg: "#cffafe",
    badgeText: "#155e75",
  },
  delivered: {
    label: "Entregado",
    headline: "Tu pedido fue entregado",
    badgeBg: "#d1fae5",
    badgeText: "#065f46",
  },
  cancelled: {
    label: "Cancelado",
    headline: "Tu pedido fue cancelado",
    badgeBg: "#fee2e2",
    badgeText: "#991b1b",
  },
  refunded: {
    label: "Reembolsado",
    headline: "Tu pedido fue reembolsado",
    badgeBg: "#fee2e2",
    badgeText: "#991b1b",
  },
};

export function orderStatusUpdateEmail(data: OrderStatusUpdateData) {
  const isPaidEvent = data.event === "paid";
  const statusInfo = STATUS_META[data.status] || {
    label: data.status.replace(/_/g, " "),
    headline: "Actualización de tu pedido",
    badgeBg: "#f1f5f9",
    badgeText: "#334155",
  };

  const subject = isPaidEvent
    ? `Pago confirmado - Pedido ${data.orderNumber} - B2B Wholesale`
    : `Pedido ${data.orderNumber}: ${statusInfo.label} - B2B Wholesale`;

  const headline = isPaidEvent ? "Hemos confirmado el pago de tu pedido" : statusInfo.headline;
  const badgeBg = isPaidEvent ? "#d1fae5" : statusInfo.badgeBg;
  const badgeText = isPaidEvent ? "#065f46" : statusInfo.badgeText;
  const badgeLabel = isPaidEvent ? "Pagado" : statusInfo.label;

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const orderUrl = `${baseUrl}/orders/${encodeURIComponent(data.orderId)}`;

  return {
    to: data.to,
    subject,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 24px; }
          .header { background: #0f172a; color: white; padding: 24px; border-radius: 8px 8px 0 0; }
          .header h1 { margin: 0; font-size: 22px; }
          .content { background: #f8fafc; padding: 24px; border-radius: 0 0 8px 8px; }
          .box { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #e2e8f0; }
          .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f1f5f9; }
          .row:last-child { border-bottom: none; }
          .badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; background: ${badgeBg}; color: ${badgeText}; }
          .button { display: inline-block; background: #0f172a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 12px; }
          .footer { margin-top: 24px; font-size: 12px; color: #64748b; text-align: center; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>B2B Wholesale</h1>
          </div>
          <div class="content">
            <h2>${headline}</h2>
            <p>Hola <strong>${data.companyName}</strong>,</p>
            <p>Hay una nueva actualización para tu pedido <strong>#${data.orderNumber}</strong>.</p>
            <div class="box">
              <div class="row">
                <span>Pedido:</span>
                <strong>#${data.orderNumber}</strong>
              </div>
              <div class="row">
                <span>Estado actual:</span>
                <span class="badge">${badgeLabel}</span>
              </div>
              <div class="row">
                <span>Total:</span>
                <strong>${formatCurrency(data.totalAmount, data.currency)}</strong>
              </div>
            </div>
            <a href="${orderUrl}" class="button">Ver Detalle del Pedido</a>
            <div class="footer">
              <p>B2B Wholesale · Notificación automática del sistema</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `Hola ${data.companyName}, ${headline}. Pedido #${data.orderNumber} (${badgeLabel}) - Total: ${formatCurrency(data.totalAmount, data.currency)}. Ver detalle: ${orderUrl}`,
  };
}
