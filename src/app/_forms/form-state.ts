import type { z } from "zod";

export type FormState = { readonly status: "idle" | "error" | "success"; readonly message: string };

export const IDLE: FormState = { status: "idle", message: "" };

export function formError(message: string): FormState {
  return { status: "error", message };
}

export function formSuccess(message: string): FormState {
  return { status: "success", message };
}

export function firstIssue(error: z.ZodError): FormState {
  return formError(error.issues[0]?.message ?? "Revisa los datos.");
}

/** Reads only the named fields: Next.js adds its own to every form. */
export function pickFields(form: FormData, names: readonly string[]): Record<string, FormDataEntryValue | null> {
  return Object.fromEntries(names.map((name) => [name, form.get(name)]));
}
