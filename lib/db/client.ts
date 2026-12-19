import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { getEnv, isDatabaseConfigured } from "@/lib/config/env";
import { ServiceUnavailableError } from "@/lib/http/errors";

let cachedClient: NeonQueryFunction<false, false> | null = null;
let cachedUrl: string | null = null;

export function getSql(): NeonQueryFunction<false, false> {
  if (!isDatabaseConfigured()) {
    throw new ServiceUnavailableError(
      "Database (Neon Postgres) is not configured. Please set DATABASE_URL.",
      "DATABASE_NOT_CONFIGURED"
    );
  }

  const dbUrl = getEnv().DATABASE_URL!;
  if (!cachedClient || cachedUrl !== dbUrl) {
    cachedClient = neon(dbUrl);
    cachedUrl = dbUrl;
  }

  return cachedClient;
}

export interface DatabaseHealth {
  configured: boolean;
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      ok: false,
      latencyMs: 0,
      error: "DATABASE_URL is not configured",
    };
  }

  const start = Date.now();
  try {
    const sql = getSql();
    await sql`SELECT 1 AS health`;
    return {
      configured: true,
      ok: true,
      latencyMs: Date.now() - start,
    };
  } catch (error) {
    return {
      configured: true,
      ok: false,
      latencyMs: Date.now() - start,
      error: error instanceof Error ? error.message : "Database connectivity check failed",
    };
  }
}
