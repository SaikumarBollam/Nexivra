import { isDatabaseConfigured } from "@/lib/config/env";
import { getSql } from "@/lib/db/client";
import { logger } from "@/lib/observability/logger";
import type { AIUsageLogInput, AuditEventInput } from "@/types/domain";

export async function recordAuditLog(event: AuditEventInput): Promise<void> {
  logger.info("audit_event", {
    actorId: event.actorId,
    action: event.action,
    resourceType: event.resourceType,
    resourceId: event.resourceId,
    metadata: event.metadata,
  });

  if (!isDatabaseConfigured()) return;

  try {
    const sql = getSql();
    await sql`
      INSERT INTO audit_logs (id, actor_id, action, resource_type, resource_id, metadata, ip_address)
      VALUES (
        ${crypto.randomUUID()},
        ${event.actorId},
        ${event.action},
        ${event.resourceType},
        ${event.resourceId ?? null},
        ${JSON.stringify(event.metadata ?? {})}::jsonb,
        ${event.ipAddress ?? null}
      )
    `;
  } catch (error) {
    logger.warn("Failed to persist audit log (ensure migration 001 is applied)", {
      action: event.action,
      error,
    });
  }
}

export async function recordAIUsage(input: AIUsageLogInput): Promise<void> {
  logger.info("ai_usage", {
    userId: input.userId,
    feature: input.feature,
    provider: input.provider,
    model: input.model,
    promptVersion: input.promptVersion,
    inputTokens: input.inputTokens,
    outputTokens: input.outputTokens,
    totalTokens: input.totalTokens,
    latencyMs: input.latencyMs,
    status: input.status,
    errorCode: input.errorCode,
  });

  if (!isDatabaseConfigured()) return;

  try {
    const sql = getSql();
    await sql`
      INSERT INTO ai_usage_logs (
        id, user_id, feature, provider, model, prompt_version,
        input_tokens, output_tokens, total_tokens, latency_ms, status, error_code
      )
      VALUES (
        ${crypto.randomUUID()},
        ${input.userId},
        ${input.feature},
        ${input.provider},
        ${input.model},
        ${input.promptVersion},
        ${input.inputTokens ?? null},
        ${input.outputTokens ?? null},
        ${input.totalTokens ?? null},
        ${input.latencyMs},
        ${input.status},
        ${input.errorCode ?? null}
      )
    `;
  } catch (error) {
    logger.warn("Failed to persist AI usage log (ensure migration 001 is applied)", {
      feature: input.feature,
      error,
    });
  }
}

export async function countUserAIUsageToday(userId: string): Promise<number> {
  if (!isDatabaseConfigured()) return 0;

  try {
    const sql = getSql();
    const raw = await sql`
      SELECT COUNT(*)::int AS count
      FROM ai_usage_logs
      WHERE user_id = ${userId}
        AND status = 'success'
        AND created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
    `;
    return Number((raw as Array<{ count: number | string }>)[0]?.count ?? 0);
  } catch (error) {
    logger.warn("Failed to query daily AI usage count", { userId, error });
    return 0;
  }
}
