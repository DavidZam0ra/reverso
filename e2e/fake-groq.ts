import { createServer, type Server } from "node:http";

/** Where the app has to look for the AI in these tests: GROQ_API_URL=http://127.0.0.1:4010 and any GROQ_API_KEY. */
const PORT = 4010;

export const hasFakeAi = process.env.E2E_FAKE_AI === "1";

interface ToolCall {
  readonly name: string;
  readonly arguments: unknown;
}

export type FakeAnswer = { readonly text: string } | { readonly calls: readonly ToolCall[] };

interface ChatRequest {
  readonly messages: readonly { readonly role: string; readonly content: string }[];
}

/**
 * Stands in for Groq. `answer` gets the whole conversation. It has one port, so a file that uses it runs
 * its tests one after another.
 */
export async function startFakeGroq(answer: (request: ChatRequest) => FakeAnswer, transcript = ""): Promise<Server> {
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const send = (body: unknown) => {
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify(body));
      };
      if (request.url?.endsWith("/audio/transcriptions")) return send({ text: transcript, duration: 3 });
      const result = answer(JSON.parse(Buffer.concat(chunks).toString("utf8")) as ChatRequest);
      const calls = "calls" in result ? result.calls : [];
      send({
        choices: [
          {
            message: {
              content: "text" in result ? result.text : null,
              tool_calls: calls.map((call, index) => ({
                id: `call-${index}`,
                type: "function",
                function: { name: call.name, arguments: JSON.stringify(call.arguments) },
              })),
            },
          },
        ],
        usage: { prompt_tokens: 1000, completion_tokens: 200 },
      });
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(PORT, "127.0.0.1", resolve);
  });
  return server;
}
