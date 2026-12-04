import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import axios, { type AxiosInstance, type AxiosResponse } from "axios";
import { NextRequest } from "next/server";
import { POST } from "./route";

const storeUuid = "b43bc632-6fb1-40ab-9bd5-6c9a57f337ab";
const orderPayload = {
  cart: null,
  orderTotals: {
    sub_total: 6.79,
    discount_total: 0,
    tax_total: 0,
    shipping_total: 0,
    grand_total: 16.79,
    payment_fee: 10,
    payment_method: "cod",
    payment_status: "pending",
    store_allocations: [
      {
        store_uuid: storeUuid,
        amount_minor: 1679,
        method: "cod",
        status: "pending",
      },
    ],
  },
};
const backendEnvelope = {
  data: { message: "Order placed", payload: orderPayload },
  metaData: { error: "", errorCode: null, executionTime: 12 },
};

const makeRequest = (token = "buyer-token") =>
  new NextRequest("http://localhost/api/v1/consumers/orders/place", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { "x-api-token": token } : {}),
    },
    body: JSON.stringify({ delivery_quote_token: "quote-token" }),
  });

describe("POST /api/v1/consumers/orders/place", () => {
  afterEach(() => mock.restore());

  it("translates the backend order envelope into the mobile response contract", async () => {
    const post = mock(async () => ({ data: backendEnvelope }) as AxiosResponse);
    const create = spyOn(axios, "create").mockReturnValue({
      post,
    } as unknown as AxiosInstance);

    const response = await POST(makeRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      message: "Order placed",
      payload: orderPayload,
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer buyer-token",
        }),
      }),
    );
    expect(post).toHaveBeenCalledWith("/orders/place", {
      delivery_quote_token: "quote-token",
    });
  });

  it("rejects a backend payload that cannot form a valid order result", async () => {
    const post = mock(
      async () =>
        ({
          data: {
            ...backendEnvelope,
            data: { message: "Order placed", payload: { cart: null } },
          },
        }) as AxiosResponse,
    );
    spyOn(axios, "create").mockReturnValue({
      post,
    } as unknown as AxiosInstance);

    const response = await POST(makeRequest());

    expect(response.status).toBe(502);
  });

  it("does not call the backend without the native buyer token", async () => {
    const create = spyOn(axios, "create");

    const response = await POST(makeRequest(""));

    expect(response.status).toBe(401);
    expect(create).not.toHaveBeenCalled();
  });
});
