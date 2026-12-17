import { getAccount } from "@/app/_auth/session";
import { rateLimiter, trainingHistoryOf } from "@/app/composition";
import { EXPORT_LIMIT } from "@/application/privacy/export-my-data";
import { exportTrainings } from "@/application/privacy/export-trainings";
import { download } from "../_shared/download";

/** The workouts of the signed-in user, as a spreadsheet (CSV). */
export async function GET(): Promise<Response> {
  const user = await getAccount();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!(await rateLimiter.allow(EXPORT_LIMIT, user.id))) {
    return Response.json({ error: "too_many_requests" }, { status: 429 });
  }

  return download(exportTrainings(trainingHistoryOf(user)), {
    fileName: `reverso-entrenos-${new Date().toISOString().slice(0, 10)}.csv`,
    contentType: "text/csv",
  });
}
