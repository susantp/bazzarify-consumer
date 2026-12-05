import { describe, expect, it } from "bun:test";
import { CartDeliveryQuoteSchema } from "@/modules/cart/schemas/CartDeliveryQuoteSchema";

describe("CartDeliveryQuoteSchema", () => {
  it("accepts a complete server-confirmed mixed-store quote", () => {
    const result = CartDeliveryQuoteSchema.safeParse({
      status: "available",
      reason: null,
      currency: "NPR",
      amount_minor: 425,
      stores: [
        {
          store_uuid: "11111111-1111-4111-8111-111111111111",
          amount_minor: 320,
          currency: "NPR",
          estimate_from: "2026-10-12",
          estimate_to: "2026-10-14",
          timezone: "Asia/Kathmandu",
        },
      ],
      quote_token: "opaque-server-token",
      expires_at: "2026-10-09T08:15:00+00:00",
    });
    expect(result.success).toBe(true);
  });

  it("rejects unavailable responses with a client fee or unexpected fields", () => {
    const result = CartDeliveryQuoteSchema.safeParse({
      status: "unavailable",
      reason: "Delivery is unavailable.",
      currency: null,
      amount_minor: 0,
      stores: [],
      quote_token: null,
      expires_at: null,
    });
    expect(result.success).toBe(false);
  });
});
