export const AI_FEATURES = ["parse", "coach", "report", "transcribe"] as const;
export type AiFeature = (typeof AI_FEATURES)[number];

/** Real or expected use of one call. */
export interface AiUse {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly audioSeconds: number;
  readonly costUsd: number;
}

export interface AiCall {
  readonly userId: string;
  readonly feature: AiFeature;
  readonly provider: string;
  readonly model: string;
}

/** quota: this user has used up their month. budget: the whole app has. */
export type AiRefusalReason = "quota" | "budget";

export type Reservation = { readonly id: string } | { readonly refusedBy: AiRefusalReason };

/** Keeps what the AI spends under the limits, also with several requests at the same time. */
export interface AiLedger {
  /** Takes the expected cost before calling, so that nothing is called over the limit. */
  reserve(call: AiCall, expected: AiUse, now: Date): Promise<Reservation>;
  /** Replaces what was expected with what was used. Nothing was used when the call failed. */
  settle(reservationId: string, used: AiUse | null): Promise<void>;
}
