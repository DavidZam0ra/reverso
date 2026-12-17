import { getAccount } from "@/app/_auth/session";
import { personalDataOf, rateLimiter } from "@/app/composition";
import { EXPORT_LIMIT, exportMyData } from "@/application/privacy/export-my-data";
import { download } from "../_shared/download";

/** Everything stored about the signed-in user, as one JSON file. */
export async function GET(): Promise<Response> {
  const user = await getAccount();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!(await rateLimiter.allow(EXPORT_LIMIT, user.id))) {
    return Response.json({ error: "too_many_requests" }, { status: 429 });
  }

  const now = new Date();
  return download(exportMyData(personalDataOf(user), user.email, now), {
    fileName: `reverso-${now.toISOString().slice(0, 10)}.json`,
    contentType: "application/json",
  });
}
