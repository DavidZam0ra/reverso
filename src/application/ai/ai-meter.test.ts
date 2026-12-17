import { describe, expect, it, vi } from "vitest";
import type { AiLedger, Reservation } from "@/application/ports/ai-ledger";
import { AiMeter } from "./ai-meter";

const CALL = { userId: "ana", feature: "parse", provider: "groq", model: "m" } as const;
const LIMIT = { action: "ai", maxHits: 1, windowSeconds: 60 };

function setup({ isAllowed = true, reservation = { id: "r1" } as Reservation } = {}) {
  const ledger = {
    reserve: vi.fn<AiLedger["reserve"]>(async () => reservation),
    settle: vi.fn<AiLedger["settle"]>(async () => undefined),
  };
  return { ledger, meter: new AiMeter(ledger, { allow: async () => isAllowed }) };
}

describe("AiMeter", () => {
  it("writes down the use of every call of the action", async () => {
    const { ledger, meter } = setup();
    const answer = await meter.run(CALL, LIMIT, { inputTokens: 500, costUsd: 1 }, async (counter) => {
      counter.add({ inputTokens: 100, outputTokens: 10, costUsd: 0.1 });
      counter.add({ inputTokens: 200, outputTokens: 20, costUsd: 0.2 });
      return "ok";
    });
    expect(answer).toBe("ok");
    expect(ledger.settle.mock.calls[0]?.[0]).toBe("r1");
    expect(ledger.settle.mock.calls[0]?.[1]).toMatchObject({ inputTokens: 300, outputTokens: 30, audioSeconds: 0 });
  });

  it("gives the reservation back when the call fails, and keeps what was already used", async () => {
    const { ledger, meter } = setup();
    await expect(meter.run(CALL, LIMIT, {}, () => Promise.reject(new Error("down")))).rejects.toThrow("down");
    expect(ledger.settle).toHaveBeenLastCalledWith("r1", null);
    const halfway = meter.run(CALL, LIMIT, {}, async (counter) => {
      counter.add({ inputTokens: 100 });
      throw new Error("down");
    });
    await expect(halfway).rejects.toThrow("down");
    expect(ledger.settle.mock.lastCall?.[1]).toMatchObject({ inputTokens: 100 });
  });

  it.each([
    [{ isAllowed: false }, "too_many_requests"],
    [{ reservation: { refusedBy: "quota" } as const }, "quota"],
    [{ reservation: { refusedBy: "budget" } as const }, "budget"],
  ])("never calls the AI over a limit: %j", async (options, reason) => {
    const { ledger, meter } = setup(options);
    const action = vi.fn(async () => "ok");
    await expect(meter.run(CALL, LIMIT, {}, action)).rejects.toMatchObject({ reason });
    expect(action).not.toHaveBeenCalled();
    expect(ledger.settle).not.toHaveBeenCalled();
  });
});
