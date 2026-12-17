import { z } from 'zod';

/** Every environment variable the API reads. Validated once at startup. */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  /** Proxy hops in front of the app (read in app.setup.ts). Default: 1 in production, 0 otherwise. */
  TRUST_PROXY: z.coerce.number().int().min(0).optional(),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  /** Public URL of the app, used for links in emails. */
  APP_URL: z.string().url().default('http://localhost:5173'),
  /** Company time zone: decides what "today" and "this year" mean. */
  APP_TIMEZONE: z.string().default('Asia/Bangkok'),
  /** Shift Change: credit hours that make one day of Shift Change Leave (half a day = half of this). */
  SHIFT_HOURS_PER_DAY: z.coerce.number().positive().default(8),
  /** Shift Change: months a credit stays valid, counted from the date the extra work was done. */
  SHIFT_CREDIT_VALID_MONTHS: z.coerce.number().int().positive().default(1),

  /**
   * Email: "smtp" talks to Mailpit locally or to a real server such as Gmail, "resend" uses the
   * Resend API, "none" turns email off. In production, smtp without SMTP_USER/SMTP_PASS also
   * means "off": the app runs normally and logs each email it skipped.
   */
  MAIL_DRIVER: z.enum(['smtp', 'resend', 'none']).default('smtp'),
  MAIL_FROM: z.string().default('Dottif Leave <leave@localhost>'),
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().default(1025),
  /** SMTP login, e.g. a Gmail address and its 16-letter app password. Leave unset for Mailpit. */
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  /** true = TLS from the start (port 465, Gmail). false = plain or STARTTLS (Mailpit 1025, port 587). */
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  RESEND_API_KEY: z.string().optional(),

  /** Attachments: "local" writes to UPLOAD_DIR, "s3" uses any S3-compatible bucket (Cloudflare R2, AWS S3). */
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  UPLOAD_DIR: z.string().default('./uploads'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema
    .superRefine((env, ctx) => {
      if (env.NODE_ENV === 'production' && env.MAIL_DRIVER === 'resend' && !env.RESEND_API_KEY) {
        ctx.addIssue({ code: 'custom', path: ['RESEND_API_KEY'], message: 'Required when MAIL_DRIVER=resend' });
      }
    })
    .safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  return result.data;
}
