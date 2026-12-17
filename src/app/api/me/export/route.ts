import { getAccount } from "@/app/_auth/session";
import { personalDataOf, rateLimiter } from "@/app/composition";
import { EXPORT_LIMIT, exportMyData } from "@/application/privacy/export-my-data";

/** Everything stored about the signed-in user, as one JSON file. */
export async function GET(): Promise<Response> {
  const user = await getAccount();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!(await rateLimiter.allow(EXPORT_LIMIT, user.id))) {
    return Response.json({ error: "too_many_requests" }, { status: 429 });
  }

  const now = new Date();
  const pieces = exportMyData(personalDataOf(user), user.email, now);
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await pieces.next();
        if (done) controller.close();
        else controller.enqueue(encoder.encode(value));
      } catch (error) {
        console.error("export: failed", error instanceof Error ? error.message : "unknown");
        // Breaks the download, instead of leaving a file that looks complete.
        controller.error(new Error("export failed"));
      }
    },
    async cancel() {
      await pieces.return(undefined);
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="reverso-${now.toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
