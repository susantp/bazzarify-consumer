import { isAxiosError } from "axios";
import { z } from "zod";
import { ApiResponseSchema } from "@/modules/core/schemas/ApiResponseSchema";
import axiosInstance from "@/modules/core/utils/axios.util";
import { ProductDeliveryQuoteSchema } from "@/modules/product/schemas/ProductDeliveryQuoteSchema";

const envelope = ApiResponseSchema(ProductDeliveryQuoteSchema);

function failure(status: number, error: string) {
  return Response.json(
    {
      data: { message: error, payload: null },
      metaData: { error, errorCode: status, executionTime: 0 },
    },
    { status },
  );
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  if (!z.uuid().safeParse(slug).success) {
    return failure(404, "Product not found.");
  }
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return failure(400, "The request body must be JSON.");
  }

  try {
    const upstream = await axiosInstance.post<unknown>(
      `/product/${slug}/delivery-quote`,
      input,
      { headers: { Authorization: null }, timeout: 10_000 },
    );
    const parsed = envelope.safeParse(upstream.data);
    if (
      parsed.success &&
      parsed.data.data.payload &&
      parsed.data.metaData.error === ""
    ) {
      return Response.json(parsed.data, { status: upstream.status });
    }
    console.error("[product-delivery-quote] invalid upstream response");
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
    console.error("[product-delivery-quote] upstream failure", {
      status: isAxiosError(error) ? error.response?.status : undefined,
    });
  }
  return failure(502, "The delivery estimate could not be loaded.");
}
