import { verifyPayPalWebhook, computeCRC32, isValidPayPalCertUrl } from "@/lib/paypal";

function makeHeaders(overrides: Record<string, string | null> = {}): Headers {
  const base: Record<string, string | null> = {
    "paypal-transmission-id": "t-123",
    "paypal-transmission-time": "2024-01-15T10:00:00Z",
    "paypal-webhook-id": "wh_test",
    "paypal-cert-url": "https://api.sandbox.paypal.com/v1/notifications/certs/CERT-123",
    "paypal-transmission-sig": "MEUCIGw=",
    "paypal-auth-algo": "SHA256withRSA",
    ...overrides,
  };
  return {
    get: jest.fn((key: string) => base[key] ?? null),
  } as unknown as Headers;
}

describe("PayPal Webhook Verification", () => {
  const originalWebhookId = process.env.PAYPAL_WEBHOOK_ID;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.PAYPAL_WEBHOOK_ID = "wh_test";
  });

  afterAll(() => {
    process.env.PAYPAL_WEBHOOK_ID = originalWebhookId;
  });

  describe("computeCRC32", () => {
    it("should compute CRC32 for empty string", () => {
      expect(computeCRC32("")).toBe("00000000");
    });

    it("should compute consistent CRC32 for same input", () => {
      const input = "test webhook body";
      expect(computeCRC32(input)).toBe(computeCRC32(input));
    });

    it("should compute different CRC32 for different inputs", () => {
      expect(computeCRC32("body1")).not.toBe(computeCRC32("body2"));
    });
  });

  describe("isValidPayPalCertUrl", () => {
    it("allows official PayPal production and sandbox cert URLs", () => {
      expect(isValidPayPalCertUrl("https://api.paypal.com/v1/notifications/certs/CERT-abc")).toBe(true);
      expect(isValidPayPalCertUrl("https://api.sandbox.paypal.com/v1/notifications/certs/CERT-abc")).toBe(true);
    });

    it("rejects untrusted hosts, non-HTTPS, custom ports, and invalid paths", () => {
      expect(isValidPayPalCertUrl("https://example.com/v1/notifications/certs/CERT-abc")).toBe(false);
      expect(isValidPayPalCertUrl("https://api.paypal.com.evil.com/v1/notifications/certs/CERT-abc")).toBe(false);
      expect(isValidPayPalCertUrl("http://api.paypal.com/v1/notifications/certs/CERT-abc")).toBe(false);
      expect(isValidPayPalCertUrl("https://api.paypal.com:8443/v1/notifications/certs/CERT-abc")).toBe(false);
      expect(isValidPayPalCertUrl("https://api.paypal.com/other/path")).toBe(false);
      expect(isValidPayPalCertUrl("not-a-url")).toBe(false);
    });
  });

  describe("verifyPayPalWebhook", () => {
    it("returns false when headers are missing", async () => {
      const emptyHeaders = { get: () => null } as unknown as Headers;
      expect(await verifyPayPalWebhook(emptyHeaders, "{}")).toBe(false);
    });

    it("fails closed when PAYPAL_WEBHOOK_ID is not configured", async () => {
      delete process.env.PAYPAL_WEBHOOK_ID;
      global.fetch = jest.fn();
      expect(await verifyPayPalWebhook(makeHeaders(), "{}")).toBe(false);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("returns false when webhook ID does not match", async () => {
      global.fetch = jest.fn();
      expect(
        await verifyPayPalWebhook(makeHeaders({ "paypal-webhook-id": "wh_other" }), "{}")
      ).toBe(false);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("rejects untrusted cert URLs without calling fetch (SSRF protection)", async () => {
      global.fetch = jest.fn();
      expect(
        await verifyPayPalWebhook(
          makeHeaders({ "paypal-cert-url": "https://attacker.example/cert.pem" }),
          "{}"
        )
      ).toBe(false);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("returns false when fetch certificate fails", async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 404,
        text: async () => "",
      } as unknown as Response);

      expect(await verifyPayPalWebhook(makeHeaders(), "{}")).toBe(false);
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
  });
});
