import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  MFAPI_BASE_URL: z.string().url().default('https://api.mfapi.in'),
  MFAPI_TIMEOUT: z.coerce.number().default(10000),
  CACHE_TTL_SECONDS: z.coerce.number().default(300),
  REQUESTS_PER_MINUTE: z.coerce.number().default(60)
});

export type EnvConfig = z.infer<typeof envSchema>;

export function loadConfig(): EnvConfig {
  const result = envSchema.safeParse(process.env);
  
  if (!result.success) {
    console.error('Invalid environment configuration:', result.error.format());
    process.exit(1);
  }
  
  return result.data;
}

export const config = loadConfig();