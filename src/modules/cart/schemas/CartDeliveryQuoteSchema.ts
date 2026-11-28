import { z } from "zod";

const StoreDeliveryQuoteSchema = z.strictObject({
  store_uuid: z.uuid(),
  amount_minor: z.number().int().nonnegative(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  estimate_from: z.iso.date(),
  estimate_to: z.iso.date(),
  timezone: z.string().min(1),
});

export const CartDeliveryQuoteSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("available"),
    reason: z.null(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    amount_minor: z.number().int().nonnegative(),
    stores: z.array(StoreDeliveryQuoteSchema).min(1),
    quote_token: z.string().min(1),
    expires_at: z.iso.datetime({ offset: true }),
  }),
  z.strictObject({
    status: z.enum([
      "requires_destination",
      "requires_configuration",
      "unavailable",
    ]),
    reason: z.string().min(1),
    currency: z.null(),
    amount_minor: z.null(),
    stores: z.array(StoreDeliveryQuoteSchema),
    quote_token: z.null(),
    expires_at: z.null(),
  }),
]);
