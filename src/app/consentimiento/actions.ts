"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { HOME_PATH } from "@/app/_auth/routes";
import { requireUser } from "@/app/_auth/session";
import { firstIssue, formError, pickFields, type FormState } from "@/app/_forms/form-state";
import { accountsOf } from "@/app/composition";
import { completeSignup } from "@/application/account/complete-signup";

const consentSchema = z
  .object({ accepted: z.literal("on", "Para usar Reverso tienes que aceptar la política de privacidad.") })
  .strict();

export async function acceptConsent(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const input = consentSchema.safeParse(pickFields(form, ["accepted"]));
  if (!input.success) return firstIssue(input.error);
  try {
    await completeSignup(accountsOf(user));
  } catch (error) {
    console.error("consent: could not be saved", error instanceof Error ? error.message : "unknown");
    return formError("No hemos podido guardarlo. Vuelve a intentarlo en un momento.");
  }
  redirect(HOME_PATH);
}
