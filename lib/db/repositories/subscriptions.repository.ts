import { getPlanEntitlements } from "@/lib/billing/plans";
import { isDatabaseConfigured } from "@/lib/config/env";
import { getSql } from "@/lib/db/client";
import { logger } from "@/lib/observability/logger";
import type { SubscriptionDTO, SubscriptionPlan } from "@/types/domain";

interface SubscriptionRow {
  plan: string;
  status: string;
  current_period_end: Date | string | null;
}

export async function getUserSubscription(userId: string): Promise<SubscriptionDTO> {
  if (!isDatabaseConfigured()) {
    return {
      plan: "free",
      status: "active",
      currentPeriodEnd: null,
      entitlements: getPlanEntitlements("free"),
    };
  }

  try {
    const sql = getSql();
    const raw = await sql`
      SELECT plan, status, current_period_end
      FROM subscriptions
      WHERE owner_type = 'user' AND owner_id = ${userId}
      LIMIT 1
    `;
    const row = (raw as SubscriptionRow[])[0];
    if (!row) {
      return {
        plan: "free",
        status: "active",
        currentPeriodEnd: null,
        entitlements: getPlanEntitlements("free"),
      };
    }

    const plan = row.plan as SubscriptionPlan;
    return {
      plan,
      status: row.status as SubscriptionDTO["status"],
      currentPeriodEnd: row.current_period_end
        ? new Date(row.current_period_end).toISOString()
        : null,
      entitlements: getPlanEntitlements(plan),
    };
  } catch (error) {
    logger.warn("Failed to read subscription, defaulting to free plan", { userId, error });
    return {
      plan: "free",
      status: "active",
      currentPeriodEnd: null,
      entitlements: getPlanEntitlements("free"),
    };
  }
}

export async function upsertUserSubscriptionFromWebhook(input: {
  userId: string;
  plan: SubscriptionPlan;
  status: SubscriptionDTO["status"];
  providerCustomerId?: string;
  providerSubscriptionId?: string;
  currentPeriodEnd?: Date | null;
}): Promise<void> {
  const sql = getSql();
  await sql`
    INSERT INTO subscriptions (
      id, owner_type, owner_id, plan, status,
      provider_customer_id, provider_subscription_id, current_period_end, updated_at
    )
    VALUES (
      ${crypto.randomUUID()},
      'user',
      ${input.userId},
      ${input.plan},
      ${input.status},
      ${input.providerCustomerId ?? null},
      ${input.providerSubscriptionId ?? null},
      ${input.currentPeriodEnd ?? null},
      CURRENT_TIMESTAMP
    )
    ON CONFLICT (owner_type, owner_id) DO UPDATE SET
      plan = EXCLUDED.plan,
      status = EXCLUDED.status,
      provider_customer_id = COALESCE(EXCLUDED.provider_customer_id, subscriptions.provider_customer_id),
      provider_subscription_id = COALESCE(EXCLUDED.provider_subscription_id, subscriptions.provider_subscription_id),
      current_period_end = EXCLUDED.current_period_end,
      updated_at = CURRENT_TIMESTAMP
  `;
}
