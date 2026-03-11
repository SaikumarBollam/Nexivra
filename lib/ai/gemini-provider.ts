import { GoogleGenAI } from "@google/genai";
import { getEnv, isGeminiConfigured } from "@/lib/config/env";
import { ServiceUnavailableError } from "@/lib/http/errors";
import type { AIGenerateRequest, AIGenerateResponse, AIProvider } from "@/lib/ai/provider";

const DEFAULT_TIMEOUT_MS = 25_000;
const MAX_ATTEMPTS = 2;

function isTransientError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    message.includes("429") ||
    message.includes("503") ||
    message.includes("unavailable") ||
    message.includes("timeout") ||
    message.includes("rate limit")
  );
}

async function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GeminiProvider implements AIProvider {
  readonly name = "gemini";

  async generate(request: AIGenerateRequest): Promise<AIGenerateResponse> {
    if (!isGeminiConfigured()) {
      throw new ServiceUnavailableError(
        "AI service (Gemini) is not configured. Please set GEMINI_API_KEY.",
        "AI_NOT_CONFIGURED"
      );
    }

    const apiKey = getEnv().GEMINI_API_KEY!;
    const timeoutMs = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const client = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: timeoutMs },
    });

    const start = Date.now();
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const interaction = await client.interactions.create({
          model: request.model,
          input: request.input,
          system_instruction: request.systemInstruction,
          store: false,
        });

        const text = interaction.output_text?.trim();
        if (!text) {
          throw new ServiceUnavailableError(
            "AI provider returned an empty response.",
            "AI_EMPTY_RESPONSE"
          );
        }

        return {
          text,
          provider: this.name,
          model: request.model,
          usage: {
            inputTokens: interaction.usage?.total_input_tokens,
            outputTokens: interaction.usage?.total_output_tokens,
            totalTokens: interaction.usage?.total_tokens,
          },
          latencyMs: Date.now() - start,
        };
      } catch (error) {
        lastError = error;
        if (error instanceof ServiceUnavailableError) {
          throw error;
        }
        if (attempt < MAX_ATTEMPTS && isTransientError(error)) {
          await delay(300 * attempt);
          continue;
        }
        break;
      }
    }

    throw new ServiceUnavailableError(
      "Unable to complete AI request right now. Please try again shortly.",
      "AI_PROVIDER_ERROR"
    );
  }
}
