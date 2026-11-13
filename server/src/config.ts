import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { getCorsOrigins } from "./cors.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const configSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  API_PORT: z.coerce.number().int().positive().default(3001),
  CORS_ORIGIN: z.string().optional(),
  WEB_ORIGIN: z.string().url().optional(),
  JUDGE0_URL: z.string().url().default("https://judge0-ce.p.rapidapi.com"),
  JUDGE0_API_KEY: z.string().optional(),
  JUDGE0_RAPIDAPI_HOST: z.string().optional(),
  JUDGE0_PYTHON_LANGUAGE_ID: z.coerce.number().int().positive().default(71),
});

const parsedConfig = configSchema.parse(process.env);

export const config = {
  ...parsedConfig,
  CORS_ORIGIN: getCorsOrigins(
    parsedConfig.CORS_ORIGIN,
    parsedConfig.WEB_ORIGIN,
    process.env.NODE_ENV !== "production",
  ),
};
