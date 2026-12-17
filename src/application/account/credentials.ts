import { z } from "zod";

/** Same limits as `backend.auth.emailAndPassword` in amplify.jsonc. */
export const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Escribe un email válido."));

const newPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `La contraseña necesita al menos ${MIN_PASSWORD_LENGTH} caracteres.`)
  .max(MAX_PASSWORD_LENGTH, `La contraseña puede tener como máximo ${MAX_PASSWORD_LENGTH} caracteres.`);

export const signUpSchema = z.object({ email, password: newPassword }).strict();

/** Signing in does not repeat the length rule: an older password may not follow today's. */
export const signInSchema = z
  .object({ email, password: z.string().min(1, "Escribe tu contraseña.").max(MAX_PASSWORD_LENGTH) })
  .strict();

export const passwordResetRequestSchema = z.object({ email }).strict();

export const passwordResetSchema = z
  .object({ token: z.string().min(1).max(512), password: newPassword })
  .strict();
