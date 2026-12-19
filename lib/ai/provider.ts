export interface AIUsageSummary {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface AIGenerateRequest {
  model: string;
  systemInstruction: string;
  input: string;
  timeoutMs?: number;
}

export interface AIGenerateResponse {
  text: string;
  provider: string;
  model: string;
  usage: AIUsageSummary;
  latencyMs: number;
}

export interface AIProvider {
  readonly name: string;
  generate(request: AIGenerateRequest): Promise<AIGenerateResponse>;
}
