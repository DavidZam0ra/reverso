import { Suspense } from "react";
import { ActionForm } from "@/app/_forms/ActionForm";
import { authGateway } from "@/app/composition";
import { signInWithGoogle } from "./actions";

/** Shows nothing until Google is configured in amplify.jsonc. */
export function GoogleSignIn() {
  return (
    <Suspense fallback={null}>
      <GoogleButton />
    </Suspense>
  );
}

async function GoogleButton() {
  if (!(await authGateway.isGoogleAvailable())) return null;
  return (
    <>
      <ActionForm action={signInWithGoogle} submitLabel="Continuar con Google" submitVariant="secondary" />
      <p className="text-center text-body-sm text-text-muted">o con tu email</p>
    </>
  );
}
