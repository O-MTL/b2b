jest.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number; headers?: Record<string, string> }) => ({
      body,
      status: init?.status ?? 200,
      headers: init?.headers ?? {},
    }),
  },
}));

import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

describe("Rate Limiter", () => {
  it("allows requests up to the limit and blocks subsequent ones", () => {
    const key = `test-limit-${Date.now()}`;
    const config = { limit: 3, windowMs: 60_000 };

    const r1 = checkRateLimit(key, config);
    const r2 = checkRateLimit(key, config);
    const r3 = checkRateLimit(key, config);
    const r4 = checkRateLimit(key, config);

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(2);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(1);
    expect(r3.allowed).toBe(true);
    expect(r3.remaining).toBe(0);
    expect(r4.allowed).toBe(false);
    expect(r4.remaining).toBe(0);
    expect(r4.retryAfterSeconds).toBeGreaterThan(0);

    const res = rateLimitResponse(r4) as unknown as {
      status: number;
      headers: Record<string, string>;
    };
    expect(res.status).toBe(429);
    expect(res.headers["Retry-After"]).toBeDefined();
    expect(res.headers["X-RateLimit-Limit"]).toBe("3");
    expect(res.headers["X-RateLimit-Remaining"]).toBe("0");
  });

  it("resets counter after window expires", () => {
    const key = `test-reset-${Date.now()}`;
    const nowSpy = jest.spyOn(Date, "now");
    nowSpy.mockReturnValue(1_000_000);

    expect(checkRateLimit(key, { limit: 1, windowMs: 1000 }).allowed).toBe(true);
    expect(checkRateLimit(key, { limit: 1, windowMs: 1000 }).allowed).toBe(false);

    nowSpy.mockReturnValue(1_001_500);
    expect(checkRateLimit(key, { limit: 1, windowMs: 1000 }).allowed).toBe(true);

    nowSpy.mockRestore();
  });
});
