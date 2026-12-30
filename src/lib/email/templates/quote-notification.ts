import { formatCurrency } from "@/lib/utils";

export interface QuoteNotificationData {
  to: string;
  quoteNumber: string;
  rfqNumber: string;
  companyName: string;
  status: "sent" | "viewed" | "accepted" | "rejected" | "expired";
  totalAmount: number;
  currency: string;
  validUntil: string;
  termsConditions?: string;
}

export function quoteNotificationEmail(data: QuoteNotificationData) {
  const statusLabels: Record<string, { label: string; color: string }> = {
    sent: { label: "Enviada", color: "#dbeafe" },
    viewed: { label: "Vista", color: "#fef3c7" },
    accepted: { label: "Aceptada", color: "#d1fae5" },
    rejected: { label: "Rechazada", color: "#fee2e2" },
    expired: { label: "Expirada", color: "#f1f5f9" },
  };

  const statusInfo = statusLabels[data.status] || statusLabels.sent;

  return {
    to: data.to,
    subject: `Cotización ${data.quoteNumber} - B2B Wholesale`,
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
          .badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; background: ${statusInfo.color}; color: #000; }
          .button { display: inline-block; background: #0f172a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 16px 0; }
          .footer { margin-top: 24px; font-size: 12px; color: #64748b; text-align: center; }
          .terms { background: #f1f5f9; padding: 16px; border-radius: 8px; font-size: 13px; margin-top: 16px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>B2B Wholesale</h1>
          </div>
          <div class="content">
            <h2>Cotización ${data.status === "sent" ? "Recibida" : "Actualizada"}</h2>
            <p>Hola <strong>${data.companyName}</strong>,</p>
            <p>Tienes una cotización disponible para la solicitud <strong>#${data.rfqNumber}</strong>.</p>

            <div class="order-details">
              <div class="order-row">
                <span>Número de Cotización:</span>
                <span>#${data.quoteNumber}</span>
              </div>
              <div class="order-row">
                <span>RFQ Relacionada:</span>
                <span>#${data.rfqNumber}</span>
              </div>
              <div class="order-row">
                <span>Estado:</span>
                <span><span class="badge">${statusInfo.label}</span></span>
              </div>
              <div class="order-row">
                <span>Monto Total:</span>
                <span>${formatCurrency(data.totalAmount, data.currency)}</span>
              </div>
              <div class="order-row">
                <span>Válida hasta:</span>
                <span>${new Date(data.validUntil).toLocaleDateString("es-ES")}</span>
              </div>
            </div>

            {data.termsConditions && (
              <div class="terms">
                <strong>Términos y Condiciones:</strong><br/>
                ${data.termsConditions}
              </div>
            )}

            <a href="${process.env.NEXT_PUBLIC_APP_URL || "https://b2b-wholesale.com"}/quotes" class="button">Ver Cotización</a>

            <div class="footer">
              <p>© 2024 B2B Wholesale. Todos los derechos reservados.</p>
              <p>Esta es una notificación automática, por favor no responda a este correo.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `Hola ${data.companyName}, tu cotización #${data.quoteNumber} tiene estado: ${statusInfo.label}. Monto: ${formatCurrency(data.totalAmount, data.currency)}.`,
  };
}
