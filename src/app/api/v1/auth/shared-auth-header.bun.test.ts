import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import type { AxiosAdapter, InternalAxiosRequestConfig } from "axios";
import { NextRequest } from "next/server";
import {
  authAxiosInstance,
  createAuthAxiosInstance,
  getHeadersWithToken,
} from "@/modules/core/utils/axios.util";
import { POST as login } from "../consumers/auth/login/credentials/route";
import { POST as register } from "../consumers/auth/register/credentials/route";
import { GET as oauthRedirect } from "./redirect/route";
import { GET as oauthCallback } from "./callback/route";

const originalAdapter = authAxiosInstance.defaults.adapter;
const syntheticUserToken = "synthetic-user-token";
let capturedRequests: InternalAxiosRequestConfig[] = [];

const offlineAdapter: AxiosAdapter = async (config) => {
  capturedRequests.push(config);

  return {
    data: {
      data: {
        payload: {
          redirectUrl: "https://provider.example.test/authorize",
          token: syntheticUserToken,
        },
      },
      metaData: { error: "", errorCode: 200 },
    },
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  };
};

function expectNoAuthorizationHeader(): void {
  expect(capturedRequests).toHaveLength(1);
  expect(capturedRequests[0]?.headers.has("Authorization")).toBeFalse();
}

describe("shared auth client authorization boundaries", () => {
  beforeEach(() => {
    capturedRequests = [];
    authAxiosInstance.defaults.adapter = offlineAdapter;
  });

  afterEach(() => {
    authAxiosInstance.defaults.adapter = originalAdapter;
  });

  it("does not send shared authorization for credential login", async () => {
    const response = await login(
      new Request("http://localhost/api/v1/consumers/auth/login/credentials", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "buyer@example.test",
          password: "synthetic-password",
        }),
      }),
    );

    expect(response.status).toBe(200);
    expectNoAuthorizationHeader();
  });

  it("does not send shared authorization for registration", async () => {
    const response = await register(
      new Request(
        "http://localhost/api/v1/consumers/auth/register/credentials",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: "Synthetic Buyer",
            email: "buyer@example.test",
            password: "synthetic-password",
            password_confirmation: "synthetic-password",
          }),
        },
      ),
    );

    expect(response.status).toBe(200);
    expectNoAuthorizationHeader();
  });

  it("does not send shared authorization for OAuth redirect", async () => {
    const response = await oauthRedirect(
      new NextRequest(
        "http://localhost/api/v1/auth/redirect?provider=synthetic",
      ),
    );

    expect(response.status).toBe(307);
    expectNoAuthorizationHeader();
  });

  it("does not send shared authorization for OAuth callback", async () => {
    const response = await oauthCallback(
      new NextRequest(
        "http://localhost/api/v1/auth/callback?code=synthetic-code&state=synthetic-state",
      ),
    );

    expect(response.status).toBe(307);
    expectNoAuthorizationHeader();
  });

  it("keeps explicit per-user authorization for protected clients", () => {
    const expectedAuthorization = `Bearer ${syntheticUserToken}`;
    const headers = getHeadersWithToken(syntheticUserToken);
    const client = createAuthAxiosInstance(syntheticUserToken);

    expect(headers.Authorization === expectedAuthorization).toBeTrue();
    expect(
      JSON.stringify(client.defaults.headers).includes(expectedAuthorization),
    ).toBeTrue();
  });
});
