import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import axios, { type AxiosInstance, type AxiosResponse } from "axios";
import { POST } from "./route";

const quote = {
  status: "available",
  reason: null,
  currency: "NPR",
  amount_minor: 250,
  stores: [
    {
      store_uuid: "7c80f48d-793c-415d-bace-2d44fb166866",
      amount_minor: 250,
      currency: "NPR",
      estimate_from: "2026-11-27",
      estimate_to: "2026-11-28",
      timezone: "Asia/Kathmandu",
    },
  ],
  quote_token: "signed-delivery-quote",
  expires_at: "2026-11-26T12:15:00+05:45",
};

const successEnvelope = {
  data: { message: "Delivery estimate calculated", payload: quote },
  metaData: { error: "", errorCode: 20000, executionTime: 12 },
};

describe("POST /api/v1/consumers/cart/delivery-quote", () => {
  afterEach(() => mock.restore());

  it("requires the native buyer token before contacting the backend", async () => {
    const create = spyOn(axios, "create");
    const response = await POST(
      new Request("http://localhost/api/v1/consumers/cart/delivery-quote", {
        method: "POST",
        body: JSON.stringify({ shipping_information: { country: "NP" } }),
      }),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      data: { payload: null },
      metaData: { error: "Unauthorized", errorCode: 401 },
    });
    expect(create).not.toHaveBeenCalled();
  });

  it("proxies the destination with the buyer token and validates the envelope", async () => {
    const post = mock(async () => ({ data: successEnvelope, status: 200 }));
    const create = spyOn(axios, "create").mockReturnValue({
      post,
    } as unknown as AxiosInstance);
    const requestBody = {
      shipping_information: { country: "NP", city: "Kathmandu" },
    };
    const response = await POST(
      new Request("http://localhost/api/v1/consumers/cart/delivery-quote", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-token": "synthetic-buyer-token",
        },
        body: JSON.stringify(requestBody),
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(successEnvelope);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer synthetic-buyer-token",
        }),
      }),
    );
    expect(post).toHaveBeenCalledWith("/cart/delivery-quote", requestBody, {
      timeout: 10_000,
    });
  });

  it("preserves enveloped backend validation errors", async () => {
    const validationEnvelope = {
      data: { message: "Invalid delivery destination", payload: null },
      metaData: {
        error: { shipping_information: ["A valid destination is required."] },
        errorCode: 422,
        executionTime: 3,
      },
    };
    const post = mock(async () => {
      throw {
        isAxiosError: true,
        response: {
          status: 422,
          data: validationEnvelope,
        } as AxiosResponse<unknown>,
      };
    });
    spyOn(axios, "create").mockReturnValue({
      post,
    } as unknown as AxiosInstance);
    spyOn(console, "error").mockImplementation(() => undefined);

    const response = await POST(
      new Request("http://localhost/api/v1/consumers/cart/delivery-quote", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-token": "synthetic-buyer-token",
        },
        body: JSON.stringify({ shipping_information: {} }),
      }),
    );

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual(validationEnvelope);
  });
});
