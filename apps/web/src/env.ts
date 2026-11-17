import { z } from 'zod';

const DEV_DB = 'postgresql://waims:waims@localhost:5432/waims_dev';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
    DATABASE_URL: z.string().url().default(DEV_DB),
    WORKER_URL: z.string().url().default('http://localhost:8000'),
    WORKER_INTERNAL_TOKEN: z.string().optional(),
    WAIMS_API_KEY_PEPPER: z.string().optional()
  })
  .superRefine((e, ctx) => {
    // QC fix (P0-T02): never run production on the dev defaults.
    // NEXT_PHASE is set during `next build`, where runtime secrets are not present.
    if (e.NODE_ENV !== 'production' || process.env.NEXT_PHASE === 'phase-production-build') return;
    if (!process.env.DATABASE_URL || e.DATABASE_URL === DEV_DB) {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'DATABASE_URL must be set in production' });
    }
    if (!e.WORKER_INTERNAL_TOKEN || e.WORKER_INTERNAL_TOKEN.length < 32) {
      ctx.addIssue({ code: 'custom', path: ['WORKER_INTERNAL_TOKEN'], message: 'WORKER_INTERNAL_TOKEN (32+ chars) is required in production' });
    }
    if (!e.WAIMS_API_KEY_PEPPER || e.WAIMS_API_KEY_PEPPER.length < 32) {
      ctx.addIssue({ code: 'custom', path: ['WAIMS_API_KEY_PEPPER'], message: 'WAIMS_API_KEY_PEPPER (32+ chars) is required in production' });
    }
  });

export const env = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  DATABASE_URL: process.env.DATABASE_URL,
  WORKER_URL: process.env.WORKER_URL,
  WORKER_INTERNAL_TOKEN: process.env.WORKER_INTERNAL_TOKEN,
  WAIMS_API_KEY_PEPPER: process.env.WAIMS_API_KEY_PEPPER
});
