import { z } from "zod";

export const createKeySchema = z.object({
  nickname: z.string().min(1).max(100),
  key: z.string().min(10),
  provider: z.string().optional(), // auto-detected if not provided
});

export const updateKeySchema = z.object({
  nickname: z.string().min(1).max(100).optional(),
  key: z.string().min(10).optional(),
});

export const registerAppSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  logoUrl: z.string().url().optional(),
  redirectUris: z.array(z.string().url()).min(1),
  clientType: z.enum(["confidential", "public"]).default("confidential"),
});

export const updateAppSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  logoUrl: z.string().url().optional().nullable(),
  redirectUris: z.array(z.string().url()).min(1).optional(),
});

export const updateSettingsSchema = z.object({
  email: z.string().email().optional(),
  name: z.string().min(1).max(100).optional(),
  globalRateLimitTokensPerMin: z.number().int().positive().optional(),
  globalRateLimitCostPerDay: z.number().positive().optional(),
  notifyUsageAlerts: z.boolean().optional(),
  notifyKeyExpiration: z.boolean().optional(),
});

export const chatCompletionRequestSchema = z.object({
  model: z.string().min(1),
  messages: z.array(
    z.object({
      role: z.enum(["system", "user", "assistant", "tool"]),
      content: z.union([
        z.string(),
        z.array(z.object({
          type: z.enum(["text", "image_url"]),
          text: z.string().optional(),
          image_url: z.object({
            url: z.string(),
            detail: z.enum(["auto", "low", "high"]).optional(),
          }).optional(),
        })),
      ]),
      name: z.string().optional(),
      tool_calls: z.array(z.any()).optional(),
      tool_call_id: z.string().optional(),
    })
  ).min(1),
  temperature: z.number().min(0).max(2).optional(),
  top_p: z.number().min(0).max(1).optional(),
  max_tokens: z.number().int().positive().optional(),
  max_completion_tokens: z.number().int().positive().optional(),
  frequency_penalty: z.number().min(-2).max(2).optional(),
  presence_penalty: z.number().min(-2).max(2).optional(),
  stop: z.union([z.string(), z.array(z.string())]).optional(),
  stream: z.boolean().optional(),
  response_format: z.object({
    type: z.enum(["text", "json_object", "json_schema"]),
    json_schema: z.any().optional(),
  }).optional(),
  tools: z.array(z.object({
    type: z.literal("function"),
    function: z.object({
      name: z.string(),
      description: z.string().optional(),
      parameters: z.any().optional(),
    }),
  })).optional(),
  tool_choice: z.union([
    z.enum(["auto", "required", "none"]),
    z.object({
      type: z.literal("function"),
      function: z.object({ name: z.string() }),
    }),
  ]).optional(),
  seed: z.number().int().optional(),
  user: z.string().optional(),
});

export const generateApiKeySchema = z.object({
  name: z.string().min(1).max(100),
  expiresAt: z.string().datetime().optional(),
});

export const togglePermissionSchema = z.object({
  providerKeyId: z.string().uuid(),
  enabled: z.boolean(),
});
