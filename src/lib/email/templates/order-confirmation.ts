import { formatCurrency } from "@/lib/utils";

export interface OrderConfirmationData {
  to: string;
  orderNumber: string;
  companyName: string;
  totalAmount: number;
  currency: string;
  orderedAt: string;
  paymentMethod?: string;
  status?: string;
}

export function orderConfirmationEmail(data: OrderConfirmationData) {
  return {
    to: data.to,
    subject: `Confirmación de Pedido ${data.orderNumber} - B2B Wholesale`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 24px; }
          .header { background: #0f172a; color: white; padding: 24px; border-radius: 8px 8px 0 0; }
          .header h1 { margin: 0; font-size: 24px; }
          .content { background: #f8fafc; padding: 24px; border-radius: 0 0 8px 8px; }
          .order-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #e2e8f0; }
          .order-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f1f5f9; }
          .total-row { font-weight: bold; font-size: 18px; border-top: 2px solid #0f172a; padding-top: 12px; margin-top: 12px; }
          .button { display: inline-block; background: #0f172a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 16px 0; }
          .badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; }
          .badge-pending { background: #fef3c7; color: #92400e; }
          .badge-paid { background: #d1fae5; color: #065f46; }
          .footer { margin-top: 24px; font-size: 12px; color: #64748b; text-align: center; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>B2B Wholesale</h1>
          </div>
          <div class="content">
            <h2>Pedido Confirmado</h2>
            <p>Hola <strong>${data.companyName}</strong>,</p>
            <p>Hemos recibido tu pedido <strong>#${data.orderNumber}</strong>. Aquí tienes un resumen:</p>

            <div class="order-details">
              <div class="order-row">
                <span>Número de pedido:</span>
                <span>#${data.orderNumber}</span>
              </div>
              <div class="order-row">
                <span>Fecha:</span>
                <span>${new Date(data.orderedAt).toLocaleDateString("es-ES")}</span>
              </div>
              <div class="order-row">
                <span>Estado:</span>
                <span><span class="badge badge-${data.status || "pending_approval"}">${data.status?.replace("_", " ").toUpperCase() || "PENDIENTE"}</span></span>
              </div>
              <div class="order-row">
                <span>Método de pago:</span>
                <span>${data.paymentMethod || "No especificado"}</span>
              </div>
              <div class="order-row total-row">
                <span>Total:</span>
                <span>${formatCurrency(data.totalAmount, data.currency)}</span>
              </div>
            </div>

            <p>Puedes ver el estado de tu pedido en tu panel de cliente.</p>
            <a href="${process.env.NEXT_PUBLIC_APP_URL || "https://b2b-wholesale.com"}/orders" class="button">Ver Mis Pedidos</a>

            <div class="footer">
              <p>© 2024 B2B Wholesale. Todos los derechos reservados.</p>
              <p>Esta es una notificación automática, por favor no responda a este correo.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `Hola ${data.companyName}, tu pedido #${data.orderNumber} ha sido confirmado. Total: ${formatCurrency(data.totalAmount, data.currency)}.`,
  };
}
