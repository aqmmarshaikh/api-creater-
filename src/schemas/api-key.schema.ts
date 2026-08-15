import { z } from "zod";

export const createApiKeySchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "API Name must be at least 3 characters")
    .max(48, "API Name must not exceed 48 characters"),
  description: z
    .string()
    .trim()
    .max(256, "Description must not exceed 256 characters")
    .optional()
    .default(""),
  type: z.enum(["generic", "website", "ai"]).default("generic"),
  permissions: z
    .array(z.string())
    .min(1, "Select at least one permission scope")
    .default(["generic.read"]),
});

export type CreateApiKeySchemaInput = z.infer<typeof createApiKeySchema>;
