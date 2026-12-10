import dotenv from 'dotenv';
import { z } from 'zod';

// Load .env file when variables are not already injected by the host/test runner
dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    API_PREFIX: z.string().startsWith('/').default('/api/v1'),

    MONGO_URI: z.string().min(1, 'MONGO_URI is required'),

    JWT_ACCESS_SECRET: z
      .string()
      .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long'),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters long'),
    JWT_ACCESS_EXPIRES_IN: z.string().min(1).default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().min(1).default('7d'),

    ARGON_TIME_COST: z.coerce.number().int().min(1).default(3),
    ARGON_MEMORY_COST: z.coerce.number().int().min(1024).default(65536),
    ARGON_PARALLELISM: z.coerce.number().int().min(1).default(4),

    CORS_ORIGIN: z
      .string()
      .default('http://localhost:3000,http://localhost:8080,http://127.0.0.1:3000'),

    AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  })
  .refine((data) => data.JWT_ACCESS_SECRET !== data.JWT_REFRESH_SECRET, {
    message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct.',
    path: ['JWT_REFRESH_SECRET'],
  });

export type EnvConfig = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): EnvConfig {
  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    const fieldErrors = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid environment configuration:\n  - ${fieldErrors.join('\n  - ')}`);
  }

  return parsed.data;
}

let env: EnvConfig;
try {
  env = loadEnv();
} catch (err) {
  console.error(`❌ ${err instanceof Error ? err.message : 'Invalid environment configuration.'}`);
  process.exit(1);
}

export { env };
