"use client";

import { useState } from "react";
import { ActionForm } from "@/app/_forms/ActionForm";
import type { FormState } from "@/app/_forms/form-state";
import { forgetDeviceData } from "@/client/account/forget-device-data";
import { BottomSheet } from "@/ui/BottomSheet";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { PasswordField } from "@/ui/PasswordField";
import { deleteAccount } from "./actions";
import { DELETE_CONFIRMATION } from "./delete-confirmation";

async function deleteEverything(state: FormState, form: FormData): Promise<FormState> {
  const answer = await deleteAccount(state, form);
  if (answer.status === "success") {
    await forgetDeviceData();
    // A full load on purpose: nothing of the account stays in this page's memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/entrar?borrada=1");
  }
  return answer;
}

export function DeleteAccount({ hasPassword }: { hasPassword: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button variant="danger" onClick={() => setIsOpen(true)}>
        Borrar mi cuenta y mis datos
      </Button>
      <BottomSheet title="Borrar la cuenta" isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <p>
          Se borran tu cuenta y todo lo que has guardado, para siempre. No se puede deshacer. Si quieres una copia,
          descárgala antes.
        </p>
        <ActionForm action={deleteEverything} submitLabel="Borrar para siempre" submitVariant="danger">
          {hasPassword ? (
            <PasswordField
              label="Contraseña"
              name="confirmation"
              autoComplete="current-password"
              required
              maxLength={128}
            />
          ) : (
            <Field
              label={`Escribe ${DELETE_CONFIRMATION} para confirmar`}
              name="confirmation"
              autoComplete="off"
              required
              maxLength={128}
            />
          )}
        </ActionForm>
      </BottomSheet>
    </>
  );
}
