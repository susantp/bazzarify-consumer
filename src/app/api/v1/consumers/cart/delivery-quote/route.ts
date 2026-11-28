import { isAxiosError } from "axios";
import { ApiResponseSchema } from "@/modules/core/schemas/ApiResponseSchema";
import { createConsumerAxiosInstance } from "@/modules/core/utils/axios.util";
import { CartDeliveryQuoteSchema } from "@/modules/cart/schemas/CartDeliveryQuoteSchema";

const envelope = ApiResponseSchema(CartDeliveryQuoteSchema);

function failure(status: number, error: string) {
  return Response.json(
    {
      data: { message: error, payload: null },
      metaData: { error, errorCode: status, executionTime: 0 },
    },
    { status },
  );
}

export async function POST(request: Request) {
  const token = request.headers.get("x-api-token");
  if (!token) return failure(401, "Unauthorized");

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return failure(400, "The request body must be JSON.");
  }

  try {
    const upstream = await createConsumerAxiosInstance(token).post<unknown>(
      "/cart/delivery-quote",
      payload,
      { timeout: 10_000 },
    );
    const parsed = envelope.safeParse(upstream.data);
    if (
      parsed.success &&
      parsed.data.data.payload &&
      parsed.data.metaData.error === ""
    ) {
      return Response.json(parsed.data, { status: upstream.status });
    }
    console.error("[cart-delivery-quote] invalid upstream response");
  } catch (error) {
    if (isAxiosError(error) && error.response) {
      const parsed = envelope.safeParse(error.response.data);
      if (
        parsed.success &&
        parsed.data.data.payload === null &&
        error.response.status < 500
      ) {
        return Response.json(parsed.data, { status: error.response.status });
      }
    }
    console.error("[cart-delivery-quote] upstream failure", {
      status: isAxiosError(error) ? error.response?.status : undefined,
    });
  }
  return failure(502, "The delivery estimate could not be loaded.");
}
