"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { keepGoogleState } from "@/app/_auth/google-state";
import { HOME_PATH, SIGN_IN_PATH } from "@/app/_auth/routes";
import { startSession } from "@/app/_auth/session";
import { firstIssue, formError, formSuccess, pickFields, type FormState } from "@/app/_forms/form-state";
import { authentication, authGateway } from "@/app/composition";
import {
  passwordResetRequestSchema,
  passwordResetSchema,
  signInSchema,
  signUpSchema,
} from "@/application/account/credentials";
import type { AuthFailure } from "@/application/ports/auth-gateway";

const FAILURE_MESSAGE: Record<AuthFailure, string> = {
  invalid_credentials: "El email o la contraseña no son correctos.",
  email_not_verified: "Falta confirmar tu email. Te hemos enviado un enlace nuevo: ábrelo y vuelve a entrar.",
  invalid_token: "Este enlace ya no sirve. Pide uno nuevo.",
  rejected_password: "Esa contraseña no es válida. Prueba con otra de entre 12 y 128 caracteres.",
  too_many_attempts: "Demasiados intentos. Espera unos minutos y vuelve a probar.",
  unavailable: "No hemos podido conectar. Vuelve a intentarlo en un momento.",
};

/** Next.js has checked this origin against the host, and the backend only accepts the ones it trusts. */
async function appUrl(path: string): Promise<string> {
  const origin = (await headers()).get("origin");
  if (!origin) throw new Error("The request has no origin");
  return new URL(path, origin).toString();
}

const EMAIL_VERIFIED_PATH = `${SIGN_IN_PATH}?confirmado=1`;

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const input = signUpSchema.safeParse(pickFields(form, ["email", "password"]));
  if (!input.success) return firstIssue(input.error);
  const result = await authentication.signUp(input.data, await appUrl(EMAIL_VERIFIED_PATH));
  if (!result.ok) return formError(FAILURE_MESSAGE[result.failure]);
  return formSuccess("Revisa tu correo y abre el enlace para confirmar la cuenta. Si ya tenías una, entra con ella.");
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const input = signInSchema.safeParse(pickFields(form, ["email", "password"]));
  if (!input.success) return firstIssue(input.error);
  const result = await authentication.signIn(input.data, await appUrl(EMAIL_VERIFIED_PATH));
  if (!result.ok) return formError(FAILURE_MESSAGE[result.failure]);
  await startSession(result.value);
  redirect(HOME_PATH);
}

export async function signInWithGoogle(): Promise<FormState> {
  const origin = await appUrl("/");
  const result = await authGateway.startGoogleSignIn(origin);
  if (!result.ok) return formError(FAILURE_MESSAGE[result.failure]);
  await keepGoogleState(result.value.state, origin.startsWith("https:"));
  redirect(result.value.url);
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const input = passwordResetRequestSchema.safeParse(pickFields(form, ["email"]));
  if (!input.success) return firstIssue(input.error);
  const result = await authentication.requestPasswordReset(input.data.email, await appUrl("/restablecer"));
  if (!result.ok) return formError(FAILURE_MESSAGE[result.failure]);
  return formSuccess("Si hay una cuenta con ese email, te hemos enviado un enlace. Caduca en 1 hora.");
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const input = passwordResetSchema.safeParse(pickFields(form, ["token", "password"]));
  if (!input.success) return firstIssue(input.error);
  const result = await authGateway.resetPassword(input.data.token, input.data.password);
  if (!result.ok) return formError(FAILURE_MESSAGE[result.failure]);
  redirect(`${SIGN_IN_PATH}?restablecida=1`);
}
