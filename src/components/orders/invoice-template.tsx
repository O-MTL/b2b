import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Order } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";

const STATUS_LABELS: Record<string, string> = {
  draft: "Borrador",
  pending_approval: "Pendiente de Aprobación",
  approved: "Aprobado",
  processing: "Procesando",
  shipped: "Enviado",
  delivered: "Entregado",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  paypal: "PayPal",
  bank_transfer: "Transferencia Bancaria",
  credit_terms: "Crédito Empresarial",
  credit_account: "Cuenta Corriente",
};

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 10,
    color: "#333333",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 28,
  },
  companyBlock: {
    maxWidth: "60%",
  },
  company: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#0f172a",
    marginBottom: 4,
  },
  invoiceTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#0f172a",
    textAlign: "right",
  },
  invoiceNumber: {
    fontSize: 11,
    textAlign: "right",
    marginTop: 4,
    color: "#475569",
  },
  infoBlock: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 22,
  },
  infoBox: {
    width: "48%",
  },
  infoLabel: {
    fontSize: 8,
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  infoText: {
    fontSize: 10,
    lineHeight: 1.45,
  },
  table: {
    width: "100%",
    marginBottom: 24,
    borderTopWidth: 1,
    borderColor: "#e2e8f0",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderColor: "#f1f5f9",
  },
  tableHeader: {
    backgroundColor: "#f8fafc",
    fontWeight: "bold",
    fontSize: 9,
    color: "#475569",
  },
  tableCell: {
    fontSize: 9,
    paddingRight: 4,
  },
  cellProduct: { width: "36%" },
  cellSku: { width: "18%", textAlign: "center" },
  cellQty: { width: "12%", textAlign: "center" },
  cellPrice: { width: "17%", textAlign: "right" },
  cellTotal: { width: "17%", textAlign: "right", paddingRight: 0 },
  totalsSection: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 28,
  },
  totalsTable: {
    width: 220,
  },
  totalsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  totalsLabel: {
    fontSize: 10,
    color: "#64748b",
  },
  totalsValue: {
    fontSize: 10,
    fontWeight: "bold",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 8,
    marginTop: 4,
    borderTopWidth: 1,
    borderColor: "#cbd5e1",
  },
  totalLabel: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#0f172a",
  },
  totalValue: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#0f172a",
  },
  footer: {
    marginTop: 36,
    borderTopWidth: 1,
    borderColor: "#e2e8f0",
    paddingTop: 14,
    fontSize: 8,
    color: "#94a3b8",
    lineHeight: 1.5,
  },
});

export function InvoicePDF({ order }: { order: Order }) {
  const company = order.company;
  const items = order.items || [];
  const currency = order.currency || "USD";

  const subtotal = Number(order.subtotal || 0);
  const discount = Number(order.discount_amount || 0);
  const tax = Number(order.tax_amount || 0);
  const shipping = Number(order.shipping_amount || 0);
  const total = Number(order.total_amount || 0);

  const paymentMethodKey = order.payment_method || "";
  const paymentMethod =
    PAYMENT_METHOD_LABELS[paymentMethodKey] ||
    (paymentMethodKey ? paymentMethodKey.replace(/_/g, " ") : "No especificado");
  const statusLabel =
    STATUS_LABELS[order.status] || (order.status ? order.status.replace(/_/g, " ") : "Pendiente");
  const orderedDate = order.ordered_at
    ? new Date(order.ordered_at).toLocaleDateString("es-ES")
    : new Date().toLocaleDateString("es-ES");
  const paidAt = order.paid_at ? new Date(order.paid_at).toLocaleDateString("es-ES") : null;

  const billing = company?.billing_address || order.billing_address;
  const billingLine1 = [billing?.street, billing?.city, billing?.state].filter(Boolean).join(", ");
  const billingLine2 = [billing?.country, billing?.postal_code].filter(Boolean).join(" ");

  return (
    <Document title={`Factura ${order.order_number || order.id}`} author="B2B Wholesale">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.companyBlock}>
            <Text style={styles.company}>{company?.name || "B2B Wholesale"}</Text>
            {(company?.trade_name || company?.tax_id || company?.email) && (
              <Text style={styles.infoText}>
                {[
                  company?.trade_name,
                  company?.tax_id ? `NIF/CUIT: ${company.tax_id}` : null,
                  company?.email,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            )}
            {billingLine1 ? <Text style={styles.infoText}>{billingLine1}</Text> : null}
            {billingLine2 ? <Text style={styles.infoText}>{billingLine2}</Text> : null}
          </View>
          <View>
            <Text style={styles.invoiceTitle}>FACTURA</Text>
            <Text style={styles.invoiceNumber}>#{order.order_number || order.id}</Text>
          </View>
        </View>

        <View style={styles.infoBlock}>
          <View style={styles.infoBox}>
            <Text style={styles.infoLabel}>Facturado a</Text>
            <Text style={styles.infoText}>
              {company?.trade_name || company?.name || "Cliente"}
            </Text>
            {company?.email ? <Text style={styles.infoText}>{company.email}</Text> : null}
          </View>
          <View style={styles.infoBox}>
            <Text style={styles.infoLabel}>Detalles del Pedido</Text>
            <Text style={styles.infoText}>Nº Pedido: {order.order_number || order.id}</Text>
            <Text style={styles.infoText}>Fecha: {orderedDate}</Text>
            <Text style={styles.infoText}>Estado: {statusLabel}</Text>
            <Text style={styles.infoText}>Método de Pago: {paymentMethod}</Text>
            {paidAt ? <Text style={styles.infoText}>Fecha de Pago: {paidAt}</Text> : null}
          </View>
        </View>

        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={[styles.tableCell, styles.cellProduct]}>Producto</Text>
            <Text style={[styles.tableCell, styles.cellSku]}>SKU</Text>
            <Text style={[styles.tableCell, styles.cellQty]}>Cant.</Text>
            <Text style={[styles.tableCell, styles.cellPrice]}>Precio Unit.</Text>
            <Text style={[styles.tableCell, styles.cellTotal]}>Total</Text>
          </View>
          {items.map((item) => (
            <View key={item.id} style={styles.tableRow}>
              <Text style={[styles.tableCell, styles.cellProduct]}>{item.name}</Text>
              <Text style={[styles.tableCell, styles.cellSku]}>{item.sku}</Text>
              <Text style={[styles.tableCell, styles.cellQty]}>{String(item.quantity)}</Text>
              <Text style={[styles.tableCell, styles.cellPrice]}>
                {formatCurrency(Number(item.unit_price || 0), currency)}
              </Text>
              <Text style={[styles.tableCell, styles.cellTotal]}>
                {formatCurrency(Number(item.line_total || 0), currency)}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.totalsSection}>
          <View style={styles.totalsTable}>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Subtotal</Text>
              <Text style={styles.totalsValue}>{formatCurrency(subtotal, currency)}</Text>
            </View>
            {discount > 0 && (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Descuento</Text>
                <Text style={styles.totalsValue}>-{formatCurrency(discount, currency)}</Text>
              </View>
            )}
            {tax > 0 && (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Impuestos</Text>
                <Text style={styles.totalsValue}>{formatCurrency(tax, currency)}</Text>
              </View>
            )}
            {shipping > 0 && (
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLabel}>Envío</Text>
                <Text style={styles.totalsValue}>{formatCurrency(shipping, currency)}</Text>
              </View>
            )}
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>TOTAL</Text>
              <Text style={styles.totalValue}>{formatCurrency(total, currency)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.footer}>
          <Text>
            B2B Wholesale - Factura generada el {new Date().toLocaleDateString("es-ES")}
          </Text>
          <Text>
            Gracias por su compra. Comprobante correspondiente al pedido{" "}
            {order.order_number || order.id}.
          </Text>
        </View>
      </Page>
    </Document>
  );
}
