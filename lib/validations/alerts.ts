import { z } from "zod";

export const createAlertSchema = z.object({
  symbol: z.string().min(1, "Asset is required"),
  name: z.string().min(1, "Asset name is required"),
  type: z.enum(["STOCK", "CRYPTO"]),
  targetPrice: z.number().positive("Target price must be positive"),
  condition: z.enum(["ABOVE", "BELOW"]),
});

export type CreateAlertInput = z.infer<typeof createAlertSchema>;
