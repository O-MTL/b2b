"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingCart,
  Trash2,
  Minus,
  Plus,
  CreditCard,
  Package,
  Landmark,
  FileText,
  AlertCircle,
  ArrowRight,
  LogIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { formatCurrency } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";
import { toast } from "@/hooks/use-toast";
import { CompanySetupCard } from "@/components/company/company-setup-card";
import type { Address, Company, UserRole } from "@/lib/types";

type PaymentMethod = "paypal" | "bank_transfer" | "credit_terms";

interface CartClientProps {
  user: { id: string; email: string } | null;
  company: Company | null;
  role?: UserRole | null;
  onCompanyCreated?: (company: Company, role: UserRole) => void;
}

const EMPTY_SHIPPING_ADDRESS: Address = {
  name: "",
  street: "",
  street2: "",
  city: "",
  state: "",
  postal_code: "",
  country: "MX",
  phone: "",
};

export function CartClient({ user, company, role, onCompanyCreated }: CartClientProps) {
  const router = useRouter();
  const {
    cartItems,
    updateQuantity: updateCartQuantity,
    setQuantity: setCartQuantity,
    removeItem: removeCartItem,
    clearCart: clearPersistentCart,
  } = useCart();

  const shippingAddresses = Array.isArray(company?.shipping_addresses)
    ? company.shipping_addresses
    : [];
  const hasBillingStreet = Boolean(company?.billing_address?.street?.trim());
  const defaultAddressMode =
    shippingAddresses.length > 0 ? "0" : hasBillingStreet ? "billing" : "custom";

  const [addressChoice, setAddressChoice] = useState<string>(defaultAddressMode);
  const [customAddress, setCustomAddress] = useState<Address>({
    ...EMPTY_SHIPPING_ADDRESS,
    name: company?.trade_name || company?.name || "",
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("paypal");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkoutStatus, setCheckoutStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const subtotal = cartItems.reduce((sum, item) => {
    const variant = item.product.variants?.find((option) => option.id === item.variantId);
    const price = variant?.base_price ?? item.product.effective_price ?? item.product.base_price;
    return sum + price * item.quantity;
  }, 0);

  const totalUnits = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const total = subtotal;
  const currency = company?.currency || "USD";
  const canPlaceOrder = !role || ["buyer", "admin", "manager"].includes(role);
  const needsCustomAddress = addressChoice === "custom";

  const handleCheckout = async () => {
    if (!user) {
      router.push("/auth/login?redirect=%2Fcart");
      return;
    }
    if (!company) {
      setError("Configura tu empresa primero para completar tu pedido.");
      return;
    }
    if (!canPlaceOrder) {
      setError("Tu rol actual no tiene permisos para crear pedidos.");
      return;
    }
    if (cartItems.length === 0) {
      setError("El carrito está vacío.");
      return;
    }

    if (needsCustomAddress) {
      if (
        !customAddress.street.trim() ||
        !customAddress.city.trim() ||
        !customAddress.postal_code.trim()
      ) {
        setError("Completa calle, ciudad y código postal para la dirección de envío.");
        return;
      }
    }

    setLoading(true);
    setError(null);
    setCheckoutStatus("Creando tu pedido...");

    try {
      const payload: Record<string, unknown> = {
        company_id: company.id,
        payment_method: paymentMethod,
        customer_notes: notes.trim() || undefined,
        items: cartItems.map((item) => ({
          product_id: item.product.id,
          variant_id: item.variantId,
          quantity: item.quantity,
        })),
      };

      if (needsCustomAddress) {
        payload.shipping_address = {
          ...customAddress,
          name: customAddress.name?.trim() || company.trade_name || company.name,
        };
      } else if (addressChoice !== "billing") {
        payload.shipping_address_id = Number(addressChoice);
      }

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo crear el pedido");
      }

      const createdOrderId = result.order.id as string;
      clearPersistentCart();

      if (paymentMethod === "paypal") {
        setCheckoutStatus("Conectando con PayPal...");
        try {
          const paypalResponse = await fetch("/api/paypal/create-order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: createdOrderId }),
          });
          const paypalResult = await paypalResponse.json();
          if (paypalResponse.ok && paypalResult.approveUrl) {
            window.location.assign(paypalResult.approveUrl);
            return;
          }
          toast({
            title: "Pedido creado",
            description:
              paypalResult.error ||
              "Tu pedido se creó correctamente. Puedes completar el pago con PayPal desde el detalle del pedido.",
          });
        } catch {
          toast({
            title: "Pedido creado",
            description:
              "Tu pedido se creó correctamente. Puedes completar el pago con PayPal desde el detalle del pedido.",
          });
        }
        router.push(`/orders/${createdOrderId}?created=1`);
        return;
      }

      toast({
        title: "Pedido confirmado",
        description: `Pedido ${result.order.order_number} creado correctamente.`,
        variant: "success",
      });
      router.push(`/orders/${createdOrderId}?created=1`);
    } catch (checkoutError) {
      console.error("Error creating order:", checkoutError);
      const message =
        checkoutError instanceof Error ? checkoutError.message : "Error al crear el pedido.";
      setError(message);
      toast({
        title: "No se pudo completar el pedido",
        description: message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setCheckoutStatus(null);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="container mx-auto py-16 px-4">
        <div className="max-w-md mx-auto text-center space-y-4">
          <ShoppingCart className="h-16 w-16 mx-auto text-muted-foreground/50" />
          <h1 className="text-2xl font-bold">Tu carrito está vacío</h1>
          <p className="text-muted-foreground">
            Agrega productos desde el catálogo para comenzar tu pedido mayorista.
          </p>
          <Button asChild size="lg">
            <Link href="/catalog">
              <Package className="mr-2 h-4 w-4" />
              Explorar Catálogo
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const checkoutButtonLabel =
    checkoutStatus ||
    (paymentMethod === "paypal"
      ? `Pagar con PayPal · ${formatCurrency(total, currency)}`
      : paymentMethod === "bank_transfer"
        ? `Confirmar Pedido (Transferencia) · ${formatCurrency(total, currency)}`
        : `Confirmar Pedido a Crédito · ${formatCurrency(total, currency)}`);

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Carrito de Compras</h1>
          <p className="text-muted-foreground">
            {cartItems.length} {cartItems.length === 1 ? "producto" : "productos"} ({totalUnits}{" "}
            {totalUnits === 1 ? "unidad" : "unidades"})
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/catalog">
            Seguir comprando
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Productos en tu carrito</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => clearPersistentCart()}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="mr-1.5 h-4 w-4" />
                Vaciar carrito
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {cartItems.map((item) => {
                const variant = item.product.variants?.find(
                  (option) => option.id === item.variantId
                );
                const unitPrice =
                  variant?.base_price ?? item.product.effective_price ?? item.product.base_price;
                const minQty = item.product.moq || 1;
                const hasStockCap =
                  item.product.track_inventory &&
                  !(variant?.allow_backorder ?? item.product.allow_backorder);
                const maxQty = hasStockCap
                  ? (variant?.stock_quantity ?? item.product.stock_quantity ?? 0)
                  : undefined;

                return (
                  <div
                    key={`${item.product.id}-${item.variantId || "main"}`}
                    className="flex flex-col sm:flex-row gap-4 p-4 border rounded-lg"
                  >
                    <Link
                      href={`/products/${item.product.slug}`}
                      className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded bg-muted flex items-center justify-center"
                    >
                      {variant?.images?.[0]?.url || item.product.images?.[0]?.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={variant?.images?.[0]?.url || item.product.images[0].url}
                          alt={item.product.name}
                          className="object-cover w-full h-full"
                        />
                      ) : (
                        <Package className="h-8 w-8 text-muted-foreground/50" />
                      )}
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/products/${item.product.slug}`}
                            className="font-medium hover:underline"
                          >
                            {item.product.name}
                            {variant ? ` - ${variant.name}` : ""}
                          </Link>
                          <p className="text-sm text-muted-foreground">
                            SKU: {variant?.sku || item.product.sku} ·{" "}
                            {formatCurrency(unitPrice, currency)} c/u
                          </p>
                          {minQty > 1 && (
                            <p className="text-xs text-muted-foreground">
                              Mínimo (MOQ): {minQty} {item.product.moq_unit}
                            </p>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeCartItem(item.product.id, item.variantId)}
                          className="text-destructive hover:text-destructive shrink-0"
                          aria-label={`Eliminar ${item.product.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 mt-3">
                        <div className="flex items-center border rounded-md">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => updateCartQuantity(item.product.id, item.variantId, -1)}
                            disabled={item.quantity <= minQty}
                            aria-label="Disminuir cantidad"
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <Input
                            type="number"
                            value={item.quantity}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              if (
                                !Number.isNaN(val) &&
                                val >= minQty &&
                                (maxQty === undefined || val <= maxQty)
                              ) {
                                setCartQuantity(item.product.id, item.variantId, val);
                              }
                            }}
                            className="w-16 text-center border-none focus-visible:ring-0 bg-transparent"
                            min={minQty}
                            max={maxQty}
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => updateCartQuantity(item.product.id, item.variantId, 1)}
                            disabled={maxQty !== undefined && item.quantity >= maxQty}
                            aria-label="Aumentar cantidad"
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                        <span className="font-semibold text-base">
                          {formatCurrency(unitPrice * item.quantity, currency)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {!user ? (
            <Card>
              <CardHeader>
                <CardTitle>Finalizar Compra</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span>{formatCurrency(total, currency)}</span>
                </div>
                <Separator />
                <p className="text-sm text-muted-foreground">
                  Inicia sesión o crea tu cuenta B2B para finalizar tu compra. Tu carrito se
                  mantendrá guardado.
                </p>
                <div className="space-y-2">
                  <Button asChild className="w-full" size="lg">
                    <Link href="/auth/login?redirect=%2Fcart">
                      <LogIn className="mr-2 h-4 w-4" />
                      Iniciar Sesión para Comprar
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/auth/register">Crear Cuenta Empresarial</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : !company ? (
            <CompanySetupCard
              compact
              defaultEmail={user.email}
              title="Paso previo: Registra tu empresa"
              description="Para generar tu pedido mayorista necesitamos vincular tu cuenta a una empresa."
              onSuccess={(createdCompany, assignedRole) => {
                onCompanyCreated?.(createdCompany, assignedRole);
                setCustomAddress((prev) => ({
                  ...prev,
                  name: createdCompany.trade_name || createdCompany.name,
                }));
              }}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Resumen y Pago</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>
                      Subtotal ({totalUnits} {totalUnits === 1 ? "unidad" : "unidades"})
                    </span>
                    <span className="font-medium">{formatCurrency(subtotal, currency)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total</span>
                    <span>{formatCurrency(total, currency)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Impuestos y envío se confirman al aprobar la orden.
                  </p>
                </div>

                <Separator />

                {/* Step 1: Shipping Address */}
                <div className="space-y-3">
                  <Label htmlFor="shipping-select" className="font-medium">
                    1. Dirección de Envío
                  </Label>
                  <select
                    id="shipping-select"
                    value={addressChoice}
                    onChange={(e) => setAddressChoice(e.target.value)}
                    className="flex h-10 w-full items-center px-3 text-sm border border-input bg-background rounded-md"
                  >
                    {shippingAddresses.map((address, index) => (
                      <option key={index} value={String(index)}>
                        {address.name || `Dirección ${index + 1}`} -{" "}
                        {[address.street, address.city].filter(Boolean).join(", ")}
                      </option>
                    ))}
                    {hasBillingStreet && (
                      <option value="billing">
                        Dirección de Facturación ({company.billing_address.street})
                      </option>
                    )}
                    <option value="custom">Ingresar dirección de envío</option>
                  </select>

                  {needsCustomAddress && (
                    <div className="space-y-2.5 rounded-lg border bg-muted/30 p-3">
                      <Input
                        placeholder="Destinatario o almacén"
                        value={customAddress.name || ""}
                        onChange={(e) =>
                          setCustomAddress({ ...customAddress, name: e.target.value })
                        }
                      />
                      <Input
                        placeholder="Calle y número *"
                        value={customAddress.street}
                        onChange={(e) =>
                          setCustomAddress({ ...customAddress, street: e.target.value })
                        }
                        required
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          placeholder="Ciudad *"
                          value={customAddress.city}
                          onChange={(e) =>
                            setCustomAddress({ ...customAddress, city: e.target.value })
                          }
                          required
                        />
                        <Input
                          placeholder="Estado / Prov."
                          value={customAddress.state}
                          onChange={(e) =>
                            setCustomAddress({ ...customAddress, state: e.target.value })
                          }
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          placeholder="Código Postal *"
                          value={customAddress.postal_code}
                          onChange={(e) =>
                            setCustomAddress({ ...customAddress, postal_code: e.target.value })
                          }
                          required
                        />
                        <select
                          value={customAddress.country}
                          onChange={(e) =>
                            setCustomAddress({ ...customAddress, country: e.target.value })
                          }
                          className="flex h-10 w-full items-center px-3 text-sm border border-input bg-background rounded-md"
                        >
                          <option value="MX">México</option>
                          <option value="US">Estados Unidos</option>
                          <option value="CO">Colombia</option>
                          <option value="PE">Perú</option>
                          <option value="AR">Argentina</option>
                          <option value="CL">Chile</option>
                          <option value="ES">España</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Step 2: Payment Method */}
                <div className="space-y-2.5">
                  <Label className="font-medium">2. Método de Pago</Label>
                  <div className="space-y-2">
                    <label
                      className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                        paymentMethod === "paypal" ? "border-primary bg-primary/5" : "hover:bg-accent/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="paypal"
                        checked={paymentMethod === "paypal"}
                        onChange={() => setPaymentMethod("paypal")}
                        className="mt-1"
                      />
                      <div className="flex-1 text-sm">
                        <div className="flex items-center gap-1.5 font-medium">
                          <CreditCard className="h-4 w-4 text-primary" />
                          PayPal
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Pago online inmediato con tarjeta o saldo PayPal
                        </p>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                        paymentMethod === "bank_transfer"
                          ? "border-primary bg-primary/5"
                          : "hover:bg-accent/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="bank_transfer"
                        checked={paymentMethod === "bank_transfer"}
                        onChange={() => setPaymentMethod("bank_transfer")}
                        className="mt-1"
                      />
                      <div className="flex-1 text-sm">
                        <div className="flex items-center gap-1.5 font-medium">
                          <Landmark className="h-4 w-4 text-primary" />
                          Transferencia Bancaria
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Genera el pedido y recibe los datos bancarios en la confirmación
                        </p>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                        paymentMethod === "credit_terms"
                          ? "border-primary bg-primary/5"
                          : "hover:bg-accent/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="credit_terms"
                        checked={paymentMethod === "credit_terms"}
                        onChange={() => setPaymentMethod("credit_terms")}
                        className="mt-1"
                      />
                      <div className="flex-1 text-sm">
                        <div className="flex items-center gap-1.5 font-medium">
                          <FileText className="h-4 w-4 text-primary" />
                          Crédito Empresarial ({company.payment_terms_days || 30} días)
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Orden de compra a cuenta corriente / factura mayorista
                        </p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Step 3: Notes */}
                <div className="space-y-2">
                  <Label htmlFor="notes">3. Notas del Pedido (Opcional)</Label>
                  <textarea
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Instrucciones especiales, horario de entrega, referencia interna..."
                    className="flex min-h-[72px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    rows={3}
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <Button
                  className="w-full"
                  size="lg"
                  onClick={handleCheckout}
                  loading={loading}
                  disabled={cartItems.length === 0 || !canPlaceOrder}
                >
                  <CreditCard className="mr-2 h-4 w-4" />
                  {checkoutButtonLabel}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
