export interface ToolCall {
  readonly id: string;
  readonly name: string;
  /** As the model wrote them: it has to be validated before use. */
  readonly arguments: string;
}

export type ModelMessage =
  | { readonly role: "system" | "user"; readonly content: string }
  | { readonly role: "assistant"; readonly content: string; readonly toolCalls?: readonly ToolCall[] }
  | { readonly role: "tool"; readonly toolCallId: string; readonly content: string };

export interface ModelTool {
  readonly name: string;
  readonly description: string;
  /** JSON Schema of the arguments. */
  readonly parameters: Readonly<Record<string, unknown>>;
}

export interface ModelRequest {
  readonly messages: readonly ModelMessage[];
  readonly tools: readonly ModelTool[];
  /** `auto` lets the model answer with text; a name makes it call that tool. */
  readonly toolChoice: "auto" | "none" | { readonly name: string };
  readonly maxOutputTokens: number;
}

export interface TokenUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export interface ModelAnswer {
  readonly text: string;
  readonly toolCalls: readonly ToolCall[];
  readonly usage: TokenUsage;
}

/** Who answers and what it costs, for the ledger. */
export interface AiProvider<Usage> {
  readonly provider: string;
  readonly model: string;
  costUsd(usage: Usage): number;
}

/** The provider did not give a usable answer. Its message never quotes the user's data. */
export class AiUnavailableError extends Error {
  override readonly name = "AiUnavailableError";
}

export interface LanguageModel extends AiProvider<TokenUsage> {
  complete(request: ModelRequest): Promise<ModelAnswer>;
}
