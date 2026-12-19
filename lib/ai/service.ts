import { getGeminiModel } from "@/lib/config/env";
import {
  countUserAIUsageToday,
  recordAIUsage,
} from "@/lib/db/repositories/audit.repository";
import { getUserSubscription } from "@/lib/db/repositories/subscriptions.repository";
import { AppError, RateLimitError } from "@/lib/http/errors";
import { GeminiProvider } from "@/lib/ai/gemini-provider";
import {
  AI_DISCLAIMER,
  COACH_SYSTEM_INSTRUCTION,
  PROMPT_VERSIONS,
  RESUME_REVIEW_SYSTEM_INSTRUCTION,
  STARTUP_REVIEW_SYSTEM_INSTRUCTION,
  buildCoachPrompt,
  buildResumeReviewPrompt,
  buildStartupReviewPrompt,
  type StartupPitchInput,
} from "@/lib/ai/prompts";
import type { AIProvider, AIUsageSummary } from "@/lib/ai/provider";
import type { AuthenticatedUser } from "@/types/domain";

let defaultProvider: AIProvider | null = null;

function getProvider(override?: AIProvider): AIProvider {
  if (override) return override;
  if (!defaultProvider) {
    defaultProvider = new GeminiProvider();
  }
  return defaultProvider;
}

export interface AIServiceResult {
  text: string;
  model: string;
  promptVersion: string;
  usage: AIUsageSummary;
  disclaimer: string;
}

async function enforceAIPlanQuota(actor: AuthenticatedUser): Promise<void> {
  const [subscription, usedToday] = await Promise.all([
    getUserSubscription(actor.userId),
    countUserAIUsageToday(actor.userId),
  ]);
  if (usedToday >= subscription.entitlements.dailyAiRequests) {
    throw new RateLimitError(
      3600,
      `Daily AI quota reached for the ${subscription.entitlements.label} plan (${subscription.entitlements.dailyAiRequests}/day).`
    );
  }
}

export async function runCareerCoach(
  actor: AuthenticatedUser,
  params: { prompt: string; context?: string },
  providerOverride?: AIProvider
): Promise<AIServiceResult> {
  await enforceAIPlanQuota(actor);
  const provider = getProvider(providerOverride);
  const model = getGeminiModel();
  const promptVersion = PROMPT_VERSIONS.COACH;
  const startedAt = Date.now();

  try {
    const response = await provider.generate({
      model,
      systemInstruction: COACH_SYSTEM_INSTRUCTION,
      input: buildCoachPrompt(params.prompt, params.context),
    });

    await recordAIUsage({
      userId: actor.userId,
      feature: "career_coach",
      provider: response.provider,
      model: response.model,
      promptVersion,
      inputTokens: response.usage.inputTokens,
      outputTokens: response.usage.outputTokens,
      totalTokens: response.usage.totalTokens,
      latencyMs: response.latencyMs,
      status: "success",
    });

    return {
      text: response.text,
      model: response.model,
      promptVersion,
      usage: response.usage,
      disclaimer: AI_DISCLAIMER,
    };
  } catch (error) {
    await recordAIUsage({
      userId: actor.userId,
      feature: "career_coach",
      provider: provider.name,
      model,
      promptVersion,
      latencyMs: Date.now() - startedAt,
      status: "error",
      errorCode: error instanceof AppError ? error.code : "UNKNOWN_ERROR",
    });
    throw error;
  }
}

export async function runStartupReview(
  actor: AuthenticatedUser,
  pitch: StartupPitchInput,
  providerOverride?: AIProvider
): Promise<AIServiceResult> {
  await enforceAIPlanQuota(actor);
  const provider = getProvider(providerOverride);
  const model = getGeminiModel();
  const promptVersion = PROMPT_VERSIONS.STARTUP_REVIEW;
  const startedAt = Date.now();

  try {
    const response = await provider.generate({
      model,
      systemInstruction: STARTUP_REVIEW_SYSTEM_INSTRUCTION,
      input: buildStartupReviewPrompt(pitch),
    });

    await recordAIUsage({
      userId: actor.userId,
      feature: "startup_review",
      provider: response.provider,
      model: response.model,
      promptVersion,
      inputTokens: response.usage.inputTokens,
      outputTokens: response.usage.outputTokens,
      totalTokens: response.usage.totalTokens,
      latencyMs: response.latencyMs,
      status: "success",
    });

    return {
      text: response.text,
      model: response.model,
      promptVersion,
      usage: response.usage,
      disclaimer: AI_DISCLAIMER,
    };
  } catch (error) {
    await recordAIUsage({
      userId: actor.userId,
      feature: "startup_review",
      provider: provider.name,
      model,
      promptVersion,
      latencyMs: Date.now() - startedAt,
      status: "error",
      errorCode: error instanceof AppError ? error.code : "UNKNOWN_ERROR",
    });
    throw error;
  }
}

export async function runResumeReview(
  actor: AuthenticatedUser,
  input: { targetRole: string; resumeText: string; jobDescription?: string },
  providerOverride?: AIProvider
): Promise<AIServiceResult> {
  await enforceAIPlanQuota(actor);
  const provider = getProvider(providerOverride);
  const model = getGeminiModel();
  const promptVersion = PROMPT_VERSIONS.RESUME_REVIEW;
  const startedAt = Date.now();

  try {
    const response = await provider.generate({
      model,
      systemInstruction: RESUME_REVIEW_SYSTEM_INSTRUCTION,
      input: buildResumeReviewPrompt(input),
    });

    await recordAIUsage({
      userId: actor.userId,
      feature: "resume_review",
      provider: response.provider,
      model: response.model,
      promptVersion,
      inputTokens: response.usage.inputTokens,
      outputTokens: response.usage.outputTokens,
      totalTokens: response.usage.totalTokens,
      latencyMs: response.latencyMs,
      status: "success",
    });

    return {
      text: response.text,
      model: response.model,
      promptVersion,
      usage: response.usage,
      disclaimer:
        "AI-generated resume feedback — always verify accuracy and apply human review to hiring decisions.",
    };
  } catch (error) {
    await recordAIUsage({
      userId: actor.userId,
      feature: "resume_review",
      provider: provider.name,
      model,
      promptVersion,
      latencyMs: Date.now() - startedAt,
      status: "error",
      errorCode: error instanceof AppError ? error.code : "UNKNOWN_ERROR",
    });
    throw error;
  }
}
