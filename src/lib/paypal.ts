import {
  CheckoutPaymentIntent,
  Client,
  Environment,
  OrdersController,
  OrderApplicationContextLandingPage,
  OrderApplicationContextShippingPreference,
  OrderApplicationContextUserAction,
  PaymentsController,
} from "@paypal/paypal-server-sdk";

// ============================================
// PAYPAL SERVER SDK CLIENT
// ============================================

let paypalClient: Client | null = null;

export function getPayPalClient(): Client {
  if (paypalClient) return paypalClient;

  const clientId = process.env.PAYPAL_CLIENT_ID!;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET!;
  const environment = process.env.PAYPAL_ENVIRONMENT === "production"
    ? Environment.Production
    : Environment.Sandbox;

  paypalClient = new Client({
    clientCredentialsAuthCredentials: {
      oAuthClientId: clientId,
      oAuthClientSecret: clientSecret,
    },
    environment,
  });

  return paypalClient;
}

// ============================================
// PAYPAL ORDERS API
// ============================================

export interface CreatePayPalOrderParams {
  amount: number;
  currency?: string;
  referenceId: string; // Our order ID
  description?: string;
  returnUrl: string;
  cancelUrl: string;
  buyerEmail?: string;
  shippingAddress?: {
    name: string;
    addressLine1: string;
    addressLine2?: string;
    adminArea2: string; // City
    adminArea1: string; // State
    postalCode: string;
    countryCode: string;
  };
}

export interface PayPalOrderResult {
  id: string;
  status: string;
  links: Array<{ rel: string; href: string; method: string }>;
}

export async function createPayPalOrder(
  params: CreatePayPalOrderParams
): Promise<PayPalOrderResult> {
  const client = getPayPalClient();
  const ordersController = new OrdersController(client);

  const collect = {
    body: {
      intent: CheckoutPaymentIntent.Capture,
      purchaseUnits: [
        {
          referenceId: params.referenceId,
          description: params.description,
          amount: {
            currencyCode: params.currency || "USD",
            value: params.amount.toFixed(2),
            breakdown: {
              itemTotal: {
                currencyCode: params.currency || "USD",
                value: params.amount.toFixed(2),
              },
            },
          },
          shipping: params.shippingAddress
            ? {
                name: { fullName: params.shippingAddress.name },
                address: {
                  addressLine1: params.shippingAddress.addressLine1,
                  addressLine2: params.shippingAddress.addressLine2,
                  adminArea2: params.shippingAddress.adminArea2,
                  adminArea1: params.shippingAddress.adminArea1,
                  postalCode: params.shippingAddress.postalCode,
                  countryCode: params.shippingAddress.countryCode,
                },
              }
            : undefined,
        },
      ],
      applicationContext: {
        returnUrl: params.returnUrl,
        cancelUrl: params.cancelUrl,
        brandName: process.env.NEXT_PUBLIC_APP_NAME || "B2B Wholesale",
        locale: "en-US",
        landingPage: OrderApplicationContextLandingPage.Login,
        shippingPreference: params.shippingAddress
          ? OrderApplicationContextShippingPreference.SetProvidedAddress
          : OrderApplicationContextShippingPreference.NoShipping,
        userAction: OrderApplicationContextUserAction.PayNow,
      },
    },
    prefer: "return=representation",
  };

  const response = await ordersController.createOrder(collect);
  return response.result as PayPalOrderResult;
}

export async function capturePayPalOrder(orderId: string) {
  const client = getPayPalClient();
  const ordersController = new OrdersController(client);

  const collect = {
    id: orderId,
    prefer: "return=representation",
  };

  const response = await ordersController.captureOrder(collect);
  return response.result;
}

export async function getPayPalOrder(orderId: string) {
  const client = getPayPalClient();
  const ordersController = new OrdersController(client);

  const collect = { id: orderId };
  const response = await ordersController.getOrder(collect);
  return response.result;
}

// ============================================
// PAYPAL REFUNDS
// ============================================

export async function refundPayPalCapture(
  captureId: string,
  amount?: number,
  currency: string = "USD"
) {
  const client = getPayPalClient();
  const paymentsController = new PaymentsController(client);

  const collect = {
    captureId,
    body: amount
      ? {
          amount: {
            value: amount.toFixed(2),
            currencyCode: currency,
          },
        }
      : {},
    prefer: "return=representation",
  };

  const response = await paymentsController.refundCapturedPayment(collect);
  return response.result;
}

// ============================================
// PAYPAL WEBHOOK VERIFICATION
// ============================================
// Implements PayPal webhook signature verification per PayPal docs:
// https://developer.paypal.com/docs/api-basics/notifications/webhooks/verify-webhook-signatures/

import { createVerify } from "crypto";

interface PayPalWebhookHeaders {
  transmissionId: string;
  timestamp: string;
  webhookId: string;
  certUrl: string;
  transmissionSig: string;
  authAlgo: string;
}

function parsePayPalHeaders(headers: Headers): PayPalWebhookHeaders | null {
  const transmissionId = headers.get("paypal-transmission-id");
  const timestamp = headers.get("paypal-transmission-time");
  const webhookId = headers.get("paypal-webhook-id");
  const certUrl = headers.get("paypal-cert-url");
  const transmissionSig = headers.get("paypal-transmission-sig");
  const authAlgo = headers.get("paypal-auth-algo");

  if (!transmissionId || !timestamp || !webhookId || !certUrl || !transmissionSig || !authAlgo) {
    return null;
  }

  return { transmissionId, timestamp, webhookId, certUrl, transmissionSig, authAlgo };
}

export function computeCRC32(data: string): string {
  // PayPal uses CRC32 (ISO 3309) - polynomial 0x04C11DB7
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }

  let crc = 0xFFFFFFFF;
  // Use Buffer to encode string to bytes (works in Node.js and jsdom)
  const bytes = Buffer.from(data, "utf8");
  for (let i = 0; i < bytes.length; i++) {
    crc = (crc >>> 8) ^ table[(crc ^ bytes[i]) & 0xFF];
  }
  return (crc ^ 0xFFFFFFFF).toString(16).toUpperCase().padStart(8, "0");
}

const ALLOWED_PAYPAL_CERT_HOSTS = new Set([
  "api.paypal.com",
  "api.sandbox.paypal.com",
]);

export function isValidPayPalCertUrl(certUrl: string): boolean {
  try {
    const parsed = new URL(certUrl);
    if (parsed.protocol !== "https:") return false;
    if (parsed.port !== "") return false;
    if (!ALLOWED_PAYPAL_CERT_HOSTS.has(parsed.hostname.toLowerCase())) return false;
    if (!parsed.pathname.startsWith("/v1/notifications/certs/")) return false;
    return true;
  } catch {
    return false;
  }
}

export async function verifyPayPalWebhook(
  headers: Headers,
  eventBody: string
): Promise<boolean> {
  const parsed = parsePayPalHeaders(headers);
  if (!parsed) {
    console.error("PayPal webhook: Missing required headers");
    return false;
  }

  const { transmissionId, timestamp, webhookId, certUrl, transmissionSig, authAlgo } = parsed;

  // Fail-closed: PAYPAL_WEBHOOK_ID MUST be configured and match the incoming header
  const expectedWebhookId = process.env.PAYPAL_WEBHOOK_ID?.trim();
  if (!expectedWebhookId) {
    console.error("PayPal webhook: PAYPAL_WEBHOOK_ID is not configured");
    return false;
  }
  if (webhookId !== expectedWebhookId) {
    console.error("PayPal webhook: Webhook ID mismatch");
    return false;
  }

  // Prevent SSRF and attacker-hosted certificates by strictly allowlisting PayPal cert URLs
  if (!isValidPayPalCertUrl(certUrl)) {
    console.error("PayPal webhook: Rejected untrusted cert URL");
    return false;
  }

  try {
    // 1. Compute CRC32 of event body
    const crc32 = computeCRC32(eventBody);

    // 2. Construct message for verification
    // Format: transmissionId|timestamp|webhookId|crc32
    const message = `${transmissionId}|${timestamp}|${webhookId}|${crc32}`;

    // 3. Download certificate from PayPal (disallow redirects to prevent host escape)
    const certResponse = await fetch(certUrl, {
      headers: { "User-Agent": "B2B-Wholesale/1.0" },
      redirect: "error",
    });
    if (!certResponse.ok) {
      console.error("PayPal webhook: Failed to download certificate", { status: certResponse.status });
      return false;
    }
    const cert = await certResponse.text();

    // 4. Verify signature using certificate's public key
    // authAlgo examples: "SHA256withRSA", "SHA1withRSA"
    // Node.js crypto.createVerify accepts "sha256", "sha1", "RSA-SHA256", etc.
    const algorithmMap: Record<string, string> = {
      "SHA256WITHRSA": "SHA256",
      "SHA1WITHRSA": "SHA1",
      "SHA384WITHRSA": "SHA384",
      "SHA512WITHRSA": "SHA512",
    };
    const normalized = authAlgo.toUpperCase().replace(/-/g, "");
    const algorithm = algorithmMap[normalized] || normalized;
    const verifier = createVerify(algorithm);
    verifier.update(message);
    verifier.end();

    const signatureBuffer = Buffer.from(transmissionSig, "base64");
    const isValid = verifier.verify(cert, signatureBuffer);

    if (!isValid) {
      console.warn("PayPal webhook: Invalid signature");
    }

    return isValid;
  } catch (error) {
    console.error("PayPal webhook verification error:", error);
    return false;
  }
}

// Convenience function for API routes
export async function verifyPayPalWebhookFromRequest(
  request: Request,
  eventBody: string
): Promise<boolean> {
  return verifyPayPalWebhook(request.headers, eventBody);
}