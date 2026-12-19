import { NextRequest, NextResponse } from "next/server";
import {
  mapStripePlanMetadata,
  verifyStripeWebhookSignature,
} from "@/lib/billing/stripe-webhook";
import { getEnv, isDatabaseConfigured } from "@/lib/config/env";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { upsertUserSubscriptionFromWebhook } from "@/lib/db/repositories/subscriptions.repository";
import {
  getRequestId,
  handleApiError,
  ServiceUnavailableError,
  ValidationError,
} from "@/lib/http/errors";
import type { SubscriptionDTO } from "@/types/domain";

export const dynamic = "force-dynamic";

interface StripeSubscriptionObject {
  id?: string;
  customer?: string;
  status?: string;
  current_period_end?: number;
  metadata?: {
    userId?: string;
    plan?: string;
  };
}

function mapStripeStatus(raw?: string): SubscriptionDTO["status"] {
  if (raw === "trialing") return "trialing";
  if (raw === "past_due") return "past_due";
  if (raw === "canceled" || raw === "cancelled" || raw === "unpaid") return "cancelled";
  return "active";
}

export async function POST(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const webhookSecret = getEnv().STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new ServiceUnavailableError(
        "Billing webhook secret (STRIPE_WEBHOOK_SECRET) is not configured.",
        "BILLING_NOT_CONFIGURED"
      );
    }

    const rawBody = await req.text();
    const signature = req.headers.get("stripe-signature");

    if (!verifyStripeWebhookSignature(rawBody, signature, webhookSecret)) {
      throw new ValidationError("Invalid or expired webhook signature.");
    }

    const event = JSON.parse(rawBody) as {
      id?: string;
      type?: string;
      data?: { object?: StripeSubscriptionObject };
    };

    const eventType = event.type || "unknown";
    const sub = event.data?.object;
    const userId = sub?.metadata?.userId;

    if (
      userId &&
      isDatabaseConfigured() &&
      (eventType === "customer.subscription.created" ||
        eventType === "customer.subscription.updated" ||
        eventType === "customer.subscription.deleted")
    ) {
      const plan =
        eventType === "customer.subscription.deleted"
          ? "free"
          : mapStripePlanMetadata(sub?.metadata?.plan);
      const status =
        eventType === "customer.subscription.deleted"
          ? "cancelled"
          : mapStripeStatus(sub?.status);

      await upsertUserSubscriptionFromWebhook({
        userId,
        plan,
        status,
        providerCustomerId: sub?.customer,
        providerSubscriptionId: sub?.id,
        currentPeriodEnd: sub?.current_period_end
          ? new Date(sub.current_period_end * 1000)
          : null,
      });

      await recordAuditLog({
        actorId: "stripe_webhook",
        action: `subscription.${eventType}`,
        resourceType: "subscription",
        resourceId: userId,
        metadata: { eventId: event.id, plan, status },
      });
    }

    return NextResponse.json(
      { received: true, type: eventType },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
