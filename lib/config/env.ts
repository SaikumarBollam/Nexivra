import { z } from "zod";

const optionalNonEmpty = z
  .string()
  .trim()
  .transform((v) => (v.length === 0 ? undefined : v))
  .optional();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: optionalNonEmpty,
  DATABASE_URL: optionalNonEmpty,
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: optionalNonEmpty,
  CLERK_SECRET_KEY: optionalNonEmpty,
  CLOUD_NAME: optionalNonEmpty,
  API_KEY: optionalNonEmpty,
  API_SECRET: optionalNonEmpty,
  GEMINI_API_KEY: optionalNonEmpty,
  GEMINI_MODEL: optionalNonEmpty,
  UPSTASH_REDIS_REST_URL: optionalNonEmpty,
  UPSTASH_REDIS_REST_TOKEN: optionalNonEmpty,
  STRIPE_SECRET_KEY: optionalNonEmpty,
  STRIPE_WEBHOOK_SECRET: optionalNonEmpty,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: optionalNonEmpty,
});

export type AppEnv = z.infer<typeof envSchema>;

/**
 * Lazily parses process.env so `next build` and unit tests can run
 * without live runtime secrets while still validating shapes when set.
 */
export function getEnv(): AppEnv {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    return {
      NODE_ENV: (process.env.NODE_ENV as AppEnv["NODE_ENV"]) || "development",
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL?.trim() || undefined,
      DATABASE_URL: process.env.DATABASE_URL?.trim() || undefined,
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:
        process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() || undefined,
      CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY?.trim() || undefined,
      CLOUD_NAME: process.env.CLOUD_NAME?.trim() || undefined,
      API_KEY: process.env.API_KEY?.trim() || undefined,
      API_SECRET: process.env.API_SECRET?.trim() || undefined,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY?.trim() || undefined,
      GEMINI_MODEL: process.env.GEMINI_MODEL?.trim() || undefined,
      UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL?.trim() || undefined,
      UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || undefined,
      STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY?.trim() || undefined,
      STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET?.trim() || undefined,
      NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:
        process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() || undefined,
    };
  }
  return parsed.data;
}

export function isDatabaseConfigured(): boolean {
  const url = getEnv().DATABASE_URL;
  return Boolean(url && (url.startsWith("postgres://") || url.startsWith("postgresql://")));
}

export function isClerkClientConfigured(): boolean {
  return Boolean(getEnv().NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
}

export function isClerkConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && env.CLERK_SECRET_KEY);
}

export function isCloudinaryConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.CLOUD_NAME && env.API_KEY && env.API_SECRET);
}

export function isGeminiConfigured(): boolean {
  return Boolean(getEnv().GEMINI_API_KEY);
}

export function isBillingConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);
}

export function isRedisRateLimitConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);
}

export function getGeminiModel(): string {
  return getEnv().GEMINI_MODEL || "gemini-4-hydrogen";
}

export interface FeatureReadiness {
  database: boolean;
  auth: boolean;
  ai: boolean;
  media: boolean;
  billing: boolean;
}

export function getFeatureReadiness(): FeatureReadiness {
  return {
    database: isDatabaseConfigured(),
    auth: isClerkConfigured(),
    ai: isGeminiConfigured(),
    media: isCloudinaryConfigured(),
    billing: isBillingConfigured(),
  };
}
