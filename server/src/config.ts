import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const configSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  API_PORT: z.coerce.number().int().positive().default(3001),
  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),
  JUDGE0_URL: z.string().url().default("https://judge0-ce.p.rapidapi.com"),
  JUDGE0_API_KEY: z.string().optional(),
  JUDGE0_RAPIDAPI_HOST: z.string().optional(),
  JUDGE0_PYTHON_LANGUAGE_ID: z.coerce.number().int().positive().default(71),
});

export const config = configSchema.parse(process.env);
