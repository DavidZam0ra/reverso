import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { takeGoogleState } from "@/app/_auth/google-state";
import { HOME_PATH, SIGN_IN_PATH } from "@/app/_auth/routes";
import { startSession } from "@/app/_auth/session";
import { authGateway } from "@/app/composition";

const FAILED_PATH = `${SIGN_IN_PATH}?google=error`;
const handleSchema = z.string().min(1).max(1024);

/** Where the browser lands back from Google; proxy.ts sends it here from the root. */
export async function GET(request: NextRequest): Promise<Response> {
  const state = await takeGoogleState();
  const handle = handleSchema.safeParse(request.nextUrl.searchParams.get("amplifygen3_resume"));
  if (!state || !handle.success) redirect(FAILED_PATH);
  const result = await authGateway.finishGoogleSignIn(handle.data, state);
  if (!result.ok) redirect(FAILED_PATH);
  await startSession(result.value);
  redirect(HOME_PATH);
}
