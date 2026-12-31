import dotenv from 'dotenv';
import { z } from 'zod';

// Load .env file when variables are not already injected by the host/test runner
dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    HOST: z.string().trim().min(1).default('0.0.0.0'),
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
      .default('http://localhost:3000, http://localhost:5173, http://localhost:8080,http://127.0.0.1:3000'),

    EMAIL_PROVIDER: z.enum(['console', 'smtp']).default('console'),
    EMAIL_FROM: z.string().trim().email().default('no-reply@recyclex.local'),
    SMTP_HOST: z.string().trim().optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_USER: z.string().trim().optional(),
    SMTP_PASSWORD: z.string().optional(),
    PASSWORD_RESET_URL: z.string().url().default('http://localhost:3000/reset-password'),
    PASSWORD_RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().min(5).max(60).default(30),
    EMAIL_VERIFICATION_URL: z.string().url().default('http://localhost:3000/verify-email'),
    EMAIL_VERIFICATION_TOKEN_TTL_MINUTES: z.coerce.number().int().min(5).max(60).default(30),

    AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  })
  .superRefine((data, ctx) => {
    if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct.',
        path: ['JWT_REFRESH_SECRET'],
      });
    }

    if (data.NODE_ENV === 'production') {
      if (data.CORS_ORIGIN.split(',').some((origin) => origin.trim() === '*')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Production CORS_ORIGIN must contain explicit frontend origins, not *.',
          path: ['CORS_ORIGIN'],
        });
      }
      if (data.EMAIL_PROVIDER !== 'smtp') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Production must use EMAIL_PROVIDER=smtp.',
          path: ['EMAIL_PROVIDER'],
        });
      }
      for (const [key, value] of [
        ['SMTP_HOST', data.SMTP_HOST],
        ['SMTP_USER', data.SMTP_USER],
        ['SMTP_PASSWORD', data.SMTP_PASSWORD],
      ] as const) {
        if (!value) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${key} is required when production SMTP email is enabled.`,
            path: [key],
          });
        }
      }
    }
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
