import crypto from "crypto";
import type { SubscriptionPlan } from "@/types/domain";

const DEFAULT_TOLERANCE_SECONDS = 300; // 5 minutes replay protection window

/**
 * Verifies Stripe webhook signatures (`Stripe-Signature: t=<ts>,v1=<hex>`)
 * using HMAC-SHA256 and constant-time comparison with replay protection.
 */
export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = DEFAULT_TOLERANCE_SECONDS
): boolean {
  if (!signatureHeader || !webhookSecret) return false;

  const parts = signatureHeader.split(",").map((part) => part.trim());
  const timestampPart = parts.find((p) => p.startsWith("t="));
  const v1Parts = parts
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3))
    .filter((hex) => /^[0-9a-f]+$/i.test(hex));

  if (!timestampPart || v1Parts.length === 0) return false;

  const timestamp = Number(timestampPart.slice(2));
  if (!Number.isFinite(timestamp) || Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    return false;
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const expectedHex = crypto
    .createHmac("sha256", webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");

  return v1Parts.some((candidateHex) => {
    const candidateBuf = Buffer.from(candidateHex, "hex");
    if (candidateBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, candidateBuf);
  });
}

const VALID_PLANS = new Set<SubscriptionPlan>([
  "free",
  "professional",
  "business",
  "enterprise",
]);

export function mapStripePlanMetadata(rawPlan?: unknown): SubscriptionPlan {
  if (typeof rawPlan === "string") {
    const normalized = rawPlan.trim().toLowerCase() as SubscriptionPlan;
    if (VALID_PLANS.has(normalized)) return normalized;
  }
  return "free";
}
