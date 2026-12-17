"use server";

import { redirect } from "next/navigation";
import { SIGN_IN_PATH } from "./routes";
import { endSession } from "./session";

export async function signOut(): Promise<void> {
  await endSession();
  redirect(SIGN_IN_PATH);
}
