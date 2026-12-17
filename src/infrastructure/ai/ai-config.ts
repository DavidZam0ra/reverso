import { z } from "zod";

const DEFAULT_MONTHLY_BUDGET_USD = 5;

const blankAsMissing = (value: unknown) => (value === "" ? undefined : value);

const environmentSchema = z.object({
  GROQ_API_KEY: z.preprocess(blankAsMissing, z.string().min(1).optional()),
  /** Only tests change it, to talk to a fake service. */
  GROQ_API_URL: z.preprocess(blankAsMissing, z.url().optional()),
  AI_MONTHLY_BUDGET_USD: z.preprocess(blankAsMissing, z.coerce.number().min(0).max(1000).default(DEFAULT_MONTHLY_BUDGET_USD)),
});

export interface AiConfig {
  readonly apiKey: string;
  readonly apiUrl: string | undefined;
  readonly monthlyBudgetUsd: number;
}

/** Null without a key: the app works the same, without the parts that need the AI. */
export function readAiConfig(environment: Readonly<Record<string, string | undefined>> = process.env): AiConfig | null {
  const { GROQ_API_KEY, GROQ_API_URL, AI_MONTHLY_BUDGET_USD } = environmentSchema.parse(environment);
  return GROQ_API_KEY ? { apiKey: GROQ_API_KEY, apiUrl: GROQ_API_URL, monthlyBudgetUsd: AI_MONTHLY_BUDGET_USD } : null;
}
