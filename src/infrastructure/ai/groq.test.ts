import { afterEach, describe, expect, it, vi } from "vitest";
import { AiUnavailableError } from "@/application/ports/language-model";
import { readAiConfig } from "./ai-config";
import { GroqClient } from "./groq-client";
import { GroqLanguageModel } from "./groq-language-model";
import { GroqTranscriber } from "./groq-transcriber";

const client = new GroqClient("key", "http://groq.test/v1");
const json = (body: unknown, status = 200) => Response.json(body, { status });

function answerWith(...answers: (Response | Error)[]) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => {
    const answer = answers.shift();
    if (!answer || answer instanceof Error) throw answer ?? new Error("no more answers");
    return answer;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

const ANSWER = {
  choices: [{ message: { content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "save", arguments: "{}" } }] } }],
  usage: { prompt_tokens: 1_000_000, completion_tokens: 0, total_tokens: 1 },
};
const REQUEST = {
  messages: [
    { role: "assistant", content: "", toolCalls: [{ id: "c0", name: "get", arguments: "{}" }] },
    { role: "tool", toolCallId: "c0", content: "[]" },
  ],
  tools: [{ name: "save", description: "", parameters: {} }],
  toolChoice: { name: "save" },
  maxOutputTokens: 100,
} as const;

describe("GroqLanguageModel", () => {
  const model = new GroqLanguageModel(client);

  it("speaks the format of the API", async () => {
    const fetchMock = answerWith(json(ANSWER));
    const answer = await model.complete(REQUEST);
    expect(answer).toEqual({ text: "", toolCalls: [{ id: "c1", name: "save", arguments: "{}" }], usage: { inputTokens: 1_000_000, outputTokens: 0 } });
    expect(model.costUsd(answer.usage)).toBeCloseTo(0.33);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://groq.test/v1/chat/completions");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      messages: [
        { role: "assistant", tool_calls: [{ id: "c0", type: "function", function: { name: "get" } }] },
        { role: "tool", tool_call_id: "c0" },
      ],
      tool_choice: { type: "function", function: { name: "save" } },
      max_completion_tokens: 100,
    });
  });

  it.each([
    [json({}, 503), 2],
    [json({}, 429), 2],
    [json({ error: { code: "tool_use_failed" } }, 400), 2],
    [json({ error: { message: "bad" } }, 400), 1],
    [json({}, 401), 1],
  ])("asks again only when it can help (%#)", async (failure, calls) => {
    const fetchMock = answerWith(failure, json(ANSWER));
    const answer = model.complete(REQUEST);
    await (calls === 2 ? expect(answer).resolves.toBeDefined() : expect(answer).rejects.toThrow(AiUnavailableError));
    expect(fetchMock).toHaveBeenCalledTimes(calls);
  });

  it("says nothing of the note when it fails", async () => {
    answerWith(json({ error: { message: "me duele la rodilla" } }, 400));
    await expect(model.complete(REQUEST)).rejects.toThrow("Groq answered 400 to /chat/completions");
    answerWith(new TypeError("fetch failed"));
    await expect(model.complete(REQUEST)).rejects.toThrow(AiUnavailableError);
  });
});

it("GroqTranscriber sends the recording and charges at least ten seconds", async () => {
  const transcriber = new GroqTranscriber(client);
  const fetchMock = answerWith(json({ text: " cinco por mil ", duration: 4.2 }));
  const transcript = await transcriber.transcribe({ audio: new Blob(["x"]), type: "audio/mp4" });
  expect(transcript).toEqual({ text: "cinco por mil", audioSeconds: 4.2 });
  expect(transcriber.costUsd(transcript)).toBe(transcriber.costUsd({ audioSeconds: 10 }));
  const form = fetchMock.mock.calls[0]?.[1].body as FormData;
  expect([form.get("language"), (form.get("file") as File).name]).toEqual(["es", "nota.m4a"]);
});

describe("readAiConfig", () => {
  it("is off without a key", () => {
    expect(readAiConfig({})).toBeNull();
    expect(readAiConfig({ GROQ_API_KEY: "" })).toBeNull();
  });

  it("has a spending cap also when nobody sets one", () => {
    expect(readAiConfig({ GROQ_API_KEY: "k", AI_MONTHLY_BUDGET_USD: "" })?.monthlyBudgetUsd).toBe(5);
    expect(readAiConfig({ GROQ_API_KEY: "k", AI_MONTHLY_BUDGET_USD: "0" })?.monthlyBudgetUsd).toBe(0);
    expect(() => readAiConfig({ GROQ_API_KEY: "k", AI_MONTHLY_BUDGET_USD: "mucho" })).toThrow();
  });
});
