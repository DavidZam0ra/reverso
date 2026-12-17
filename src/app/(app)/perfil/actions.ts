"use server";

import { z } from "zod";
import { confirmPassword, forgetSession, hasPassword, requireUser } from "@/app/_auth/session";
import { firstIssue, formError, formSuccess, pickFields, type FormState } from "@/app/_forms/form-state";
import { accountEraser, rateLimiter } from "@/app/composition";
import { DELETE_ACCOUNT_LIMIT } from "@/application/privacy/delete-account-limit";
import { DELETE_CONFIRMATION } from "./delete-confirmation";

const deleteSchema = z.object({ confirmation: z.string().min(1, "Falta la confirmación.").max(128) }).strict();

const UNAVAILABLE = "No hemos podido borrar la cuenta. Vuelve a intentarlo en un momento.";

/** The account is always the one of the session: nothing in the form says which. */
export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const input = deleteSchema.safeParse(pickFields(form, ["confirmation"]));
  if (!input.success) return firstIssue(input.error);
  const { confirmation } = input.data;

  try {
    if (!(await rateLimiter.allow(DELETE_ACCOUNT_LIMIT, user.id))) {
      return formError("Demasiados intentos. Espera unos minutos y vuelve a probar.");
    }
    if (await hasPassword()) {
      const confirmed = await confirmPassword(confirmation);
      if (!confirmed.ok) {
        return formError(confirmed.failure === "invalid_credentials" ? "Esa contraseña no es correcta." : UNAVAILABLE);
      }
    } else if (confirmation.trim() !== DELETE_CONFIRMATION) {
      return formError(`Escribe ${DELETE_CONFIRMATION}, en mayúsculas.`);
    }
    await accountEraser.erase(user.id);
  } catch (error) {
    console.error("account: deletion failed", error instanceof Error ? error.message : "unknown");
    return formError(UNAVAILABLE);
  }
  await forgetSession();
  return formSuccess("Cuenta borrada.");
}
