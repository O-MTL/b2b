export interface LowStockAlertItem {
  id: string;
  name: string;
  sku: string;
  stockQuantity: number;
  lowStockThreshold: number;
}

export function lowStockAlertEmail({
  to,
  items,
}: {
  to: string;
  items: LowStockAlertItem[];
}) {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const rowsHtml = items
    .map(
      (item) => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #f1f5f9;">${item.name}</td>
        <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-family: monospace;">${item.sku}</td>
        <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; text-align: center; color: #b91c1c; font-weight: bold;">${item.stockQuantity}</td>
        <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; text-align: center;">${item.lowStockThreshold}</td>
      </tr>
    `
    )
    .join("");

  const textLines = items
    .map((item) => `- ${item.name} (${item.sku}): ${item.stockQuantity} restantes (mínimo ${item.lowStockThreshold})`)
    .join("\n");

  return {
    to,
    subject: `Alerta de Stock Bajo (${items.length} ${items.length === 1 ? "producto" : "productos"}) - B2B Wholesale`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 24px; }
          .header { background: #991b1b; color: white; padding: 24px; border-radius: 8px 8px 0 0; }
          .header h1 { margin: 0; font-size: 20px; }
          .content { background: #f8fafc; padding: 24px; border-radius: 0 0 8px 8px; }
          table { width: 100%; border-collapse: collapse; background: white; border-radius: 8px; overflow: hidden; margin: 16px 0; }
          th { background: #f1f5f9; text-align: left; padding: 10px 8px; font-size: 12px; color: #475569; }
          .button { display: inline-block; background: #0f172a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Alerta de Stock Bajo - B2B Wholesale</h1>
          </div>
          <div class="content">
            <p>Los siguientes productos alcanzaron o bajaron de su umbral mínimo de inventario:</p>
            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>SKU</th>
                  <th style="text-align:center;">Stock</th>
                  <th style="text-align:center;">Umbral</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
            <a href="${baseUrl}/admin/products" class="button">Gestionar Inventario</a>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `Alerta de Stock Bajo:\n${textLines}\n\nGestionar inventario: ${baseUrl}/admin/products`,
  };
}
