import { NextResponse } from "next/server";
import { getFeatureReadiness } from "@/lib/config/env";
import { checkDatabaseHealth } from "@/lib/db/client";
import type { HealthStatusDTO } from "@/types/domain";

export const dynamic = "force-dynamic";

export async function GET() {
  const services = getFeatureReadiness();
  const database = await checkDatabaseHealth();

  let status: HealthStatusDTO["status"] = "healthy";
  if (database.configured && !database.ok) {
    status = "unhealthy";
  } else if (!services.database || !services.auth || !services.ai || !services.media) {
    status = "degraded";
  }

  const payload: HealthStatusDTO = {
    status,
    version: "1.0.0",
    timestamp: new Date().toISOString(),
    database,
    services,
  };

  return NextResponse.json(payload, {
    status: status === "unhealthy" ? 503 : 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
