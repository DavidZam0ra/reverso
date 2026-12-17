import type { AiCall, AiLedger, AiRefusalReason, AiUse } from "@/application/ports/ai-ledger";
import type { RateLimit, RateLimiter } from "@/application/ports/rate-limiter";

/** Not called: the user, or the whole app, has reached a limit. */
export class AiRefusedError extends Error {
  override readonly name = "AiRefusedError";
  constructor(readonly reason: AiRefusalReason | "too_many_requests") {
    super(`AI refused by ${reason}`);
  }
}

const NOTHING: AiUse = { inputTokens: 0, outputTokens: 0, audioSeconds: 0, costUsd: 0 };

/** Adds up the calls of one action: a question to the coach can take several. */
export class UseCounter {
  private total = NOTHING;

  add(use: Partial<AiUse>): void {
    this.total = {
      inputTokens: this.total.inputTokens + (use.inputTokens ?? 0),
      outputTokens: this.total.outputTokens + (use.outputTokens ?? 0),
      audioSeconds: this.total.audioSeconds + (use.audioSeconds ?? 0),
      costUsd: this.total.costUsd + (use.costUsd ?? 0),
    };
  }

  /** Null when the provider answered nothing. */
  get used(): AiUse | null {
    return this.total === NOTHING ? null : this.total;
  }
}

/** The only way to the AI: checks the limits before and writes down the use after, also when it fails halfway. */
export class AiMeter {
  constructor(
    private readonly ledger: AiLedger,
    private readonly rateLimiter: RateLimiter,
  ) {}

  async run<T>(
    call: AiCall,
    limit: RateLimit,
    expected: Partial<AiUse>,
    action: (counter: UseCounter) => Promise<T>,
  ): Promise<T> {
    if (!(await this.rateLimiter.allow(limit, call.userId))) throw new AiRefusedError("too_many_requests");
    const reservation = await this.ledger.reserve(call, { ...NOTHING, ...expected }, new Date());
    if ("refusedBy" in reservation) throw new AiRefusedError(reservation.refusedBy);
    const counter = new UseCounter();
    try {
      return await action(counter);
    } finally {
      await this.ledger.settle(reservation.id, counter.used);
    }
  }
}
