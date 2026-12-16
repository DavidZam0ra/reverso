import { databaseHealth } from "@/app/composition";
import { hasValidCronSecret } from "../_shared/cron-secret";

/**
 * Daily ping from GitHub Actions so the Basic plan does not pause the backend
 * after 7 days without use. Whether this counts as "use" is not documented by
 * Amplify: watch the backend status during the first weeks.
 */
export async function POST(request: Request): Promise<Response> {
  if (!hasValidCronSecret(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    await databaseHealth.ping();
    return Response.json({ ok: true });
  } catch (error) {
    // Error name only: connector messages can include connection details.
    console.error("keepalive: database ping failed", error instanceof Error ? error.name : "unknown");
    return Response.json({ error: "database_unavailable" }, { status: 503 });
  }
}
